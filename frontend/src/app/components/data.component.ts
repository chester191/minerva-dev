import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-data',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="data">
      <h2>Data</h2>
      <input type="file" (change)="onUpload($event)" />
      <ul>
        <li *ngFor="let f of files">{{ f }}</li>
      </ul>
    </div>
  `,
  styles: [`
    .data { 
      padding: 16px; 
      background: #121212; 
      color: #e0e0e0; 
      height: 100%; 
      overflow: auto;
    }
  `]
})
export class DataComponent implements OnInit {
  files: string[] = [];
  private get apiBase() {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }
  constructor(private http: HttpClient) {}
  ngOnInit() {
    this.http.get<any>(`${this.apiBase}/api/data`).subscribe(res => this.files = res.files || []);
  }
  onUpload(e: any) {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    this.http.post(`${this.apiBase}/api/data/upload`, fd).subscribe(() => this.ngOnInit());
  }
}
