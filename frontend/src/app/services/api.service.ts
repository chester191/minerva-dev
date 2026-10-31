import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  get apiBase(): string {
    if (typeof window === 'undefined') return 'http://localhost:3000';
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }

  constructor(private http: HttpClient) {}

  getCourses(): Observable<any> {
    return this.http.get(`${this.apiBase}/api/courses`);
  }

  uploadPdf(file: File): Observable<any> {
    const fd = new FormData();
    fd.append('pdf', file);
    return this.http.post(`${this.apiBase}/api/courses/upload`, fd);
  }
}
