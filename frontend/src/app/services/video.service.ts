import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { VideoSession } from '../models/models';

@Injectable({ providedIn: 'root' })
export class VideoService {
  constructor(private http: HttpClient) {}

  // ---------------- Session management (regular HTTP) ----------------

  // Either the patient or the doctor on the appointment can call this;
  // whoever calls first creates the room, the other side gets the same
  // room_code back.
  startSession(appointmentId: number): Observable<VideoSession> {
    return this.http.post<VideoSession>(
      `${environment.apiUrl}/video-sessions/${appointmentId}/start`,
      {}
    );
  }

  getSession(appointmentId: number): Observable<VideoSession> {
    return this.http.get<VideoSession>(`${environment.apiUrl}/video-sessions/${appointmentId}`);
  }

  endSession(appointmentId: number): Observable<VideoSession> {
    return this.http.post<VideoSession>(
      `${environment.apiUrl}/video-sessions/${appointmentId}/end`,
      {}
    );
  }

  // ---------------- WebRTC signaling (WebSocket) ----------------

  /**
   * Opens the signaling channel for a room. Returns an object with:
   * - messages$: an Observable emitting every JSON message relayed from the
   *   other participant (SDP offers/answers, ICE candidates)
   * - send(data): sends a JSON-serializable message to the other participant
   * - close(): closes the WebSocket when the call ends
   *
   * This class only handles the signaling *transport* — actually creating
   * the RTCPeerConnection, calling getUserMedia, and wiring the offer/
   * answer/ICE exchange belongs in the video-call component itself, since
   * that's where the <video> elements and camera/mic permissions live.
   * Typical component usage:
   *
   *   const signaling = this.videoService.connectSignaling(session.room_code);
   *   const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
   *
   *   signaling.messages$.subscribe(async (msg) => {
   *     if (msg.type === 'offer') {
   *       await pc.setRemoteDescription(msg);
   *       const answer = await pc.createAnswer();
   *       await pc.setLocalDescription(answer);
   *       signaling.send(answer);
   *     } else if (msg.type === 'answer') {
   *       await pc.setRemoteDescription(msg);
   *     } else if (msg.type === 'ice-candidate') {
   *       await pc.addIceCandidate(msg.candidate);
   *     }
   *   });
   *
   *   pc.onicecandidate = (event) => {
   *     if (event.candidate) signaling.send({ type: 'ice-candidate', candidate: event.candidate });
   *   };
   */
  connectSignaling(roomCode: string): {
    messages$: Observable<any>;
    send: (data: unknown) => void;
    close: () => void;
  } {
    const wsUrl = environment.apiUrl.replace(/^http/, 'ws');
    const socket = new WebSocket(`${wsUrl}/ws/video/${roomCode}`);
    const messages$ = new Subject<any>();

    socket.onmessage = (event) => {
      try {
        messages$.next(JSON.parse(event.data));
      } catch {
        // Ignore malformed messages rather than crashing the signaling stream
      }
    };
    socket.onerror = (event) => messages$.error(event);
    socket.onclose = () => messages$.complete();

    return {
      messages$: messages$.asObservable(),
      send: (data: unknown) => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify(data));
        }
      },
      close: () => socket.close(),
    };
  }
}
