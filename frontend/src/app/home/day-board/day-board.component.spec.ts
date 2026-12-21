import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { DayBoardComponent } from './day-board.component';
import { makeDoctor } from '../../testing';
import { toIsoDate } from '../../shared/dates';

describe('DayBoardComponent', () => {
  let http: HttpTestingController;

  /** A day far enough ahead that none of its slots are in the past. */
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const day = toIsoDate(tomorrow);

  function create() {
    TestBed.configureTestingModule({
      imports: [DayBoardComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DayBoardComponent);
    fixture.componentRef.setInput('doctors', [makeDoctor({ id: 7 }), makeDoctor({ id: 8 })]);
    fixture.componentInstance.pickDate(day);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('lays every free time on the board and books the one clicked', () => {
    const fixture = create();
    http.expectOne((r) => r.url.endsWith('/doctors/7/availability')).flush([
      { start: `${day}T09:00:00`, end: `${day}T09:30:00` },
      { start: `${day}T09:30:00`, end: `${day}T10:00:00` }
    ]);
    http.expectOne((r) => r.url.endsWith('/doctors/8/availability')).flush([
      { start: `${day}T14:00:00`, end: `${day}T14:30:00` }
    ]);
    fixture.detectChanges();

    const tiles: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('.slot'));
    expect(tiles.length).toBe(3);
    expect(fixture.componentInstance.axis().from).toBe(9 * 60);
    expect(fixture.componentInstance.axis().to).toBe(15 * 60);

    let booked: unknown;
    fixture.componentInstance.book.subscribe((value) => (booked = value));
    tiles[2].click();
    expect(booked).toEqual({ doctorId: 8, date: day, slot: `${day}T14:00:00` });
  });

  it('says so when a doctor has no free time that day', () => {
    const fixture = create();
    http.expectOne((r) => r.url.endsWith('/doctors/7/availability')).flush([
      { start: `${day}T09:00:00`, end: `${day}T09:30:00` }
    ]);
    http.expectOne((r) => r.url.endsWith('/doctors/8/availability')).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.none').length).toBe(1);
  });
});
