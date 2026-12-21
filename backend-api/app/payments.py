"""
Payment gateway integration.

The rest of the app only talks to two calls every gateway has: create a
transaction (`initiate_payment`) and confirm it went through
(`verify_payment`). Which gateway is used comes from PAYMENT_GATEWAY:

- `mock` (default): always succeeds, no merchant account needed. The whole
  booking -> pay -> confirmed flow works offline.
- `zarinpal`: the real ZarinPal v4 API. Needs ZARINPAL_MERCHANT_ID. With
  ZARINPAL_SANDBOX=true (the default) it uses sandbox.zarinpal.com, where any
  36-character merchant id works and no real money moves.

ZarinPal flow:
1. initiate -> POST {api}/pg/v4/payment/request.json, get an `authority`
   and send the patient to {pay}/pg/StartPay/{authority}
2. ZarinPal sends the patient back to PAYMENT_CALLBACK_URL with
   ?Authority=...&Status=OK|NOK
3. the frontend's callback page calls POST /payments/verify, which calls
   {api}/pg/v4/payment/verify.json (code 100 = verified, 101 = already
   verified) and confirms the appointment
"""

import os
import uuid
from dataclasses import dataclass
from typing import Optional

import httpx


@dataclass
class InitiateResult:
    transaction_id: str
    redirect_url: Optional[str]


class PaymentError(Exception):
    """The gateway refused the request or could not be reached."""


class PaymentGateway:
    name = "base"

    def initiate_payment(
        self,
        amount: int,
        description: str,
        callback_url: str,
        mobile: Optional[str] = None,
        email: Optional[str] = None,
    ) -> InitiateResult:
        raise NotImplementedError

    def verify_payment(self, transaction_id: str, amount: int) -> bool:
        raise NotImplementedError


class MockGateway(PaymentGateway):
    """Always "succeeds". There is no payment page to visit, so redirect_url
    is None and the frontend confirms the payment right away."""

    name = "mock"

    def initiate_payment(self, amount, description, callback_url, mobile=None, email=None):
        return InitiateResult(
            transaction_id=f"MOCK-{uuid.uuid4().hex[:10].upper()}", redirect_url=None
        )

    def verify_payment(self, transaction_id, amount):
        return True


class ZarinPalGateway(PaymentGateway):
    name = "zarinpal"

    def __init__(self, merchant_id: str, sandbox: bool = True, timeout: float = 15.0):
        if not merchant_id:
            raise ValueError("ZARINPAL_MERCHANT_ID is required for the ZarinPal gateway")
        self.merchant_id = merchant_id
        self.sandbox = sandbox
        self.api_base = "https://sandbox.zarinpal.com" if sandbox else "https://payment.zarinpal.com"
        self.pay_base = "https://sandbox.zarinpal.com" if sandbox else "https://www.zarinpal.com"
        self.timeout = timeout

    def _post(self, path: str, body: dict) -> dict:
        try:
            response = httpx.post(
                f"{self.api_base}{path}",
                json=body,
                headers={"Accept": "application/json"},
                timeout=self.timeout,
            )
            payload = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise PaymentError(f"Could not reach ZarinPal: {exc}") from exc

        errors = payload.get("errors")
        if errors:
            first = errors[0] if isinstance(errors, list) else errors
            raise PaymentError(f"ZarinPal error {first.get('code')}: {first.get('message')}")
        return payload.get("data") or {}

    def initiate_payment(self, amount, description, callback_url, mobile=None, email=None):
        metadata = {k: v for k, v in (("mobile", mobile), ("email", email)) if v}
        data = self._post(
            "/pg/v4/payment/request.json",
            {
                "merchant_id": self.merchant_id,
                "amount": amount,
                # visit_price is stored in Toman, so tell ZarinPal that.
                "currency": "IRT",
                "description": description,
                "callback_url": callback_url,
                **({"metadata": metadata} if metadata else {}),
            },
        )
        if data.get("code") != 100 or not data.get("authority"):
            raise PaymentError(f"ZarinPal refused the payment request (code {data.get('code')})")
        authority = data["authority"]
        return InitiateResult(
            transaction_id=authority, redirect_url=f"{self.pay_base}/pg/StartPay/{authority}"
        )

    def verify_payment(self, transaction_id, amount):
        try:
            data = self._post(
                "/pg/v4/payment/verify.json",
                {
                    "merchant_id": self.merchant_id,
                    "amount": amount,
                    "currency": "IRT",
                    "authority": transaction_id,
                },
            )
        except PaymentError:
            return False
        return data.get("code") in (100, 101)


def _env_flag(name: str, default: str) -> bool:
    return os.getenv(name, default).lower() in ("1", "true", "yes")


PAYMENT_CALLBACK_URL = os.getenv(
    "PAYMENT_CALLBACK_URL", "http://localhost:4200/patient/payment/callback"
)


def build_gateway() -> PaymentGateway:
    kind = os.getenv("PAYMENT_GATEWAY", "mock").lower()
    if kind == "zarinpal":
        return ZarinPalGateway(
            merchant_id=os.getenv("ZARINPAL_MERCHANT_ID", ""),
            sandbox=_env_flag("ZARINPAL_SANDBOX", "true"),
        )
    return MockGateway()


gateway: PaymentGateway = build_gateway()
