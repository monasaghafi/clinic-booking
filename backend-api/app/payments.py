"""
Payment gateway integration.

Design: `initiate_payment` and `verify_payment` are the two calls every real
gateway needs (create a transaction / confirm it went through), so the rest
of the app only talks to these two functions. `MockGateway` fakes both so
the entire booking → pay → confirmed flow works with zero merchant account.

To go live with a real Iranian gateway (e.g. ZarinPal):
- POST to https://api.zarinpal.com/pg/v4/payment/request.json with your
  merchant_id, amount, callback_url -> returns an `authority` code and a
  payment page URL to redirect the patient to
- After the patient pays, ZarinPal redirects back to your callback_url with
  that authority; call /pg/v4/payment/verify.json to confirm and get a
  ref_id
Swap `gateway = MockGateway()` below for a `ZarinPalGateway` implementing
the same two methods once you have merchant credentials.
"""

import uuid


class PaymentGateway:
    def initiate_payment(self, amount: int) -> dict:
        raise NotImplementedError

    def verify_payment(self, transaction_id: str) -> bool:
        raise NotImplementedError


class MockGateway(PaymentGateway):
    """Always "succeeds" — good enough to demo/test the full flow without a
    real merchant account. transaction_id is a locally generated UUID rather
    than something returned by a real payment processor."""

    def initiate_payment(self, amount: int) -> dict:
        transaction_id = f"MOCK-{uuid.uuid4().hex[:10].upper()}"
        # A real gateway would return a URL to redirect the patient to; here
        # we just return a fake one since there's nothing to actually visit.
        return {
            "transaction_id": transaction_id,
            "redirect_url": f"https://mock-gateway.local/pay/{transaction_id}",
        }

    def verify_payment(self, transaction_id: str) -> bool:
        return True


gateway: PaymentGateway = MockGateway()
