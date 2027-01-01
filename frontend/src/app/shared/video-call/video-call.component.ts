import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { AppointmentsService } from '../../services/appointments.service';
import { DoctorsService } from '../../services/doctors.service';
import { VideoService } from '../../services/video.service';
import { Appointment } from '../../models/models';
import { SignalingMessage } from '../../models/video-signaling.model';
import { AvatarCircleComponent } from '../avatar-circle/avatar-circle.component';
import { IconComponent } from '../icon/icon.component';
import { EmptyStateComponent } from '../empty-state/empty-state.component';

const STUN_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

@Component({
  selector: 'app-video-call',
  standalone: true,
  imports: [AvatarCircleComponent, IconComponent, EmptyStateComponent],
  templateUrl: './video-call.component.html',
  styleUrl: './video-call.component.scss'
})
export class VideoCallComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly appointmentsService = inject(AppointmentsService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly videoService = inject(VideoService);
  private readonly router = inject(Router);

  readonly appointmentId = input.required<string>();

  @ViewChild('localVideo') localVideoRef?: ElementRef<HTMLVideoElement>;
  @ViewChild('remoteVideo') remoteVideoRef?: ElementRef<HTMLVideoElement>;

  readonly appointment = signal<Appointment | null>(null);
  readonly connecting = signal(true);
  readonly remoteConnected = signal(false);
  readonly micOn = signal(true);
  readonly cameraOn = signal(true);
  readonly otherPartyName = signal('');
  readonly mediaError = signal<string | null>(null);

  private signaling: { messages$: { subscribe: (fn: (msg: SignalingMessage) => void) => void }; send: (data: unknown) => void; close: () => void } | null = null;
  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private pendingIceCandidates: RTCIceCandidateInit[] = [];
  private remoteDescriptionSet = false;

  ngOnInit(): void {
    const id = Number(this.appointmentId());
    const state = history.state as Record<string, any> | null;

    if (state?.['appointment']?.id === id) {
      this.appointment.set(state['appointment']);
      this.resolveOtherPartyName();
      this.connect();
      return;
    }

    const role = this.authService.currentUser()?.role;
    const fetch$ = role === 'doctor'
      ? this.appointmentsService.doctorAppointments()
      : this.appointmentsService.myAppointments();

    fetch$.subscribe((appointments) => {
      this.appointment.set(appointments.find((a) => a.id === id) ?? null);
      if (this.appointment()) {
        this.resolveOtherPartyName();
        this.connect();
      } else {
        this.connecting.set(false);
      }
    });
  }

  private resolveOtherPartyName(): void {
    const appointment = this.appointment();
    if (!appointment) return;

    if (this.authService.currentUser()?.role === 'doctor') {
      this.otherPartyName.set(appointment.patient.full_name);
    } else {
      this.doctorsService.getDoctor(appointment.doctor_id).subscribe((doctor) => {
        this.otherPartyName.set(doctor.user.full_name);
      });
    }
  }

  private connect(): void {
    const appointment = this.appointment();
    if (!appointment) return;

    this.videoService.startSession(appointment.id).subscribe(async (session) => {
      this.signaling = this.videoService.connectSignaling(session.room_code);
      this.signaling.messages$.subscribe((msg) => this.onSignalingMessage(msg));

      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch {
        this.connecting.set(false);
        this.mediaError.set('دسترسی به دوربین یا میکروفون ممکن نیست.');
        return;
      }

      if (this.localVideoRef) {
        this.localVideoRef.nativeElement.srcObject = this.localStream;
      }

      this.peerConnection = new RTCPeerConnection({ iceServers: STUN_SERVERS });
      for (const track of this.localStream.getTracks()) {
        this.peerConnection.addTrack(track, this.localStream);
      }

      this.peerConnection.ontrack = (event) => {
        if (this.remoteVideoRef) {
          this.remoteVideoRef.nativeElement.srcObject = event.streams[0];
        }
        this.remoteConnected.set(true);
        this.connecting.set(false);
      };

      this.peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          this.signaling?.send({ type: 'ice-candidate', candidate: event.candidate.toJSON() });
        }
      };

      // Patient always initiates the offer; doctor always waits for it —
      // avoids racing on "who joined the room first".
      if (this.authService.currentUser()?.role === 'patient') {
        const offer = await this.peerConnection.createOffer();
        await this.peerConnection.setLocalDescription(offer);
        this.signaling.send({ type: 'offer', sdp: offer });
      }
    });
  }

  private async onSignalingMessage(msg: SignalingMessage): Promise<void> {
    const pc = this.peerConnection;
    if (!pc) return;

    if (msg.type === 'offer') {
      await pc.setRemoteDescription(msg.sdp);
      this.remoteDescriptionSet = true;
      await this.flushPendingIceCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.signaling?.send({ type: 'answer', sdp: answer });
    } else if (msg.type === 'answer') {
      await pc.setRemoteDescription(msg.sdp);
      this.remoteDescriptionSet = true;
      await this.flushPendingIceCandidates();
    } else if (msg.type === 'ice-candidate') {
      if (this.remoteDescriptionSet) {
        await pc.addIceCandidate(msg.candidate);
      } else {
        this.pendingIceCandidates.push(msg.candidate);
      }
    }
  }

  private async flushPendingIceCandidates(): Promise<void> {
    const pc = this.peerConnection;
    if (!pc) return;
    for (const candidate of this.pendingIceCandidates) {
      await pc.addIceCandidate(candidate);
    }
    this.pendingIceCandidates = [];
  }

  toggleMic(): void {
    this.micOn.update((on) => !on);
    this.localStream?.getAudioTracks().forEach((track) => (track.enabled = this.micOn()));
  }

  toggleCamera(): void {
    this.cameraOn.update((on) => !on);
    this.localStream?.getVideoTracks().forEach((track) => (track.enabled = this.cameraOn()));
  }

  endCall(): void {
    const appointment = this.appointment();
    if (appointment) {
      this.videoService.endSession(appointment.id).subscribe();
    }
    this.teardown();
    const role = this.authService.currentUser()?.role;
    this.router.navigate(role === 'doctor' ? ['/doctor', 'today'] : ['/patient', 'appointments']);
  }

  ngOnDestroy(): void {
    this.teardown();
  }

  private teardown(): void {
    this.peerConnection?.close();
    this.peerConnection = null;
    this.signaling?.close();
    this.signaling = null;
    this.localStream?.getTracks().forEach((track) => track.stop());
    this.localStream = null;
  }
}
