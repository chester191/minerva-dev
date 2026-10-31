import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../services/api.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-courses',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="courses-page">
      <div class="header">
        <h2>Courses</h2>
      </div>
      <div class="upload-card">
        <div class="upload-zone">
          <div class="upload-icon">📄</div>
          <p>Upload a PDF textbook</p>
          <label class="upload-btn">
            Choose PDF
            <input type="file" (change)="onUpload($event)" accept=".pdf" hidden />
          </label>
          <p class="hint">or drag & drop</p>
        </div>
        <p *ngIf="message" class="message" [class.error]="message.includes('failed')">{{ message }}</p>
      </div>
      <div class="course-list" *ngIf="courses.length">
        <h3>Your Courses</h3>
        <div class="course-item" *ngFor="let c of courses">
          <div class="avatar">📚</div>
          <div class="info">
            <div class="title">{{ c.title || c }}</div>
            <div class="meta">{{ c.chapters ? c.chapters + ' chapters' : 'Ready' }}</div>
          </div>
          <div class="actions">
            <button class="present-btn" (click)="goPresent(c)">Present</button>
            <button class="delete-btn" (click)="remove(c)">Delete</button>
          </div>
        </div>
      </div>
      <div class="empty" *ngIf="!courses.length && !message">
        No courses yet. Upload a PDF to get started.
      </div>
    </div>
  `,
  styles: [`
    .courses-page {
      padding: 16px;
      background: #121212;
      color: #e0e0e0;
      height: 100%;
      overflow: auto;
    }
    .header h2 { margin: 0 0 16px; font-size: 22px; }
    .upload-card {
      background: #1a1a1a;
      border-radius: 16px;
      padding: 24px;
      margin-bottom: 24px;
      border: 1px solid #2a2a2a;
    }
    .upload-zone {
      text-align: center;
      border: 2px dashed #333;
      border-radius: 12px;
      padding: 32px 16px;
    }
    .upload-icon { font-size: 40px; margin-bottom: 8px; }
    .upload-btn {
      display: inline-block;
      background: #6c5ce7;
      color: white;
      padding: 12px 24px;
      border-radius: 24px;
      cursor: pointer;
      margin: 12px 0;
      font-weight: 500;
    }
    .hint { font-size: 13px; color: #888; margin: 0; }
    .message { margin-top: 12px; padding: 8px; border-radius: 8px; background: #1e3a2f; }
    .message.error { background: #3a1e1e; }
    .course-list h3 { font-size: 16px; margin: 0 0 12px; color: #aaa; }
    .course-item {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px;
      background: #1a1a1a;
      border-radius: 12px;
      margin-bottom: 8px;
    }
    .avatar {
      width: 44px; height: 44px; border-radius: 50%;
      background: #2a2a2a; display: flex; align-items: center; justify-content: center; font-size: 20px;
    }
    .info { flex: 1; min-width: 140px; }
    .title { font-weight: 600; word-break: break-word; }
    .meta { font-size: 13px; color: #888; }
    .actions { display: flex; gap: 8px; width: 100%; }
    .present-btn, .delete-btn {
      flex: 1;
      padding: 10px 16px;
      border-radius: 20px;
      cursor: pointer;
      font-size: 14px;
    }
    .present-btn { background: #6c5ce7; color: white; border: none; }
    .delete-btn { background: transparent; color: #e07070; border: 1px solid #5a3030; }
    .empty { text-align: center; color: #666; padding: 40px 0; }
  `]
})
export class CoursesComponent implements OnInit {
  courses: any[] = [];
  message = '';
  constructor(private api: ApiService, private router: Router) {}
  ngOnInit() { this.load(); }
  load() {
    this.api.getCourses().subscribe(res => {
      this.courses = Array.isArray(res) ? res : (res.courses || []);
    });
  }
  onUpload(e: any) {
    const file = e.target.files[0];
    if (!file) return;
    this.message = 'Uploading…';
    this.api.uploadPdf(file).subscribe({
      next: (res: any) => {
        this.message = `Uploaded. ${res.sentences} sentences. Tap Present or switch to Messaging.`;
        this.load();
      },
      error: () => this.message = 'Upload failed'
    });
  }
  goPresent(course?: any) {
    this.router.navigate(['/chat'], {
      queryParams: course?.id ? { course: course.id } : {}
    });
  }
  remove(course: any) {
    if (!course?.id) return;
    if (!confirm('Delete this PDF and its chat?')) return;
    this.api.deleteCourse(course.id).subscribe({
      next: () => {
        this.message = 'Deleted.';
        this.load();
      },
      error: () => this.message = 'Delete failed'
    });
  }
}
