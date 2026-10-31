import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-courses',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="courses">
      <h2>Courses</h2>
      <ul>
        <li *ngFor="let c of courses">{{ c.title }} ({{ c.chapters }} chapters)</li>
      </ul>
    </div>
  `
})
export class CoursesComponent implements OnInit {
  courses: any[] = [];
  constructor(private http: HttpClient) {}
  ngOnInit() {
    this.http.get('http://localhost:3000/api/courses').subscribe((data: any) => this.courses = data);
  }
}
