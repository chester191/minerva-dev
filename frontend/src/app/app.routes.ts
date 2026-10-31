import { Routes } from '@angular/router';
import { MessagingComponent } from './modules/messaging/messaging.component';
import { CoursesComponent } from './modules/courses/courses.component';
import { DataComponent } from './components/data.component';

export const routes: Routes = [
  { path: 'chat', component: MessagingComponent },
  { path: 'courses', component: CoursesComponent },
  { path: 'data', component: DataComponent },
  { path: '', redirectTo: 'chat', pathMatch: 'full' }
];
