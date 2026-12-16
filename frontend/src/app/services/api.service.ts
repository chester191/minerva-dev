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

  deleteCourse(id: string): Observable<any> {
    return this.http.delete(`${this.apiBase}/api/courses/${id}`);
  }

  getThread(courseId: string, clientId: string): Observable<any> {
    return this.http.get(`${this.apiBase}/api/courses/${courseId}/thread`, {
      params: { clientId }
    });
  }

  getProfiles(): Observable<any> {
    return this.http.get(`${this.apiBase}/api/profiles`);
  }

  saveProfile(name: string): Observable<any> {
    return this.http.post(`${this.apiBase}/api/profiles`, { name });
  }

  getSettings(clientId: string): Observable<any> {
    return this.http.get(`${this.apiBase}/api/settings`, { params: { clientId } });
  }

  saveSettings(clientId: string, multiMode: boolean): Observable<any> {
    return this.http.put(`${this.apiBase}/api/settings`, { clientId, multiMode });
  }
}
