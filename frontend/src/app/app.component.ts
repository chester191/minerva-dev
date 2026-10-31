import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="app-shell">
      <main class="main-content">
        <router-outlet></router-outlet>
      </main>
      <nav class="bottom-nav">
        <a routerLink="/chat" routerLinkActive="active">
          <span class="icon">💬</span>
          <span>Messaging</span>
        </a>
        <a routerLink="/courses" routerLinkActive="active">
          <span class="icon">📚</span>
          <span>Courses</span>
        </a>
        <a routerLink="/data" routerLinkActive="active">
          <span class="icon">📊</span>
          <span>Data</span>
        </a>
      </nav>
    </div>
  `,
  styles: [`
    .app-shell {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      background: #121212;
      color: #e0e0e0;
      overflow: hidden;
    }
    .main-content {
      flex: 1;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      padding-bottom: 64px;
    }
    .main-content > :not(router-outlet) {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }
    .bottom-nav {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      display: flex;
      background: #1a1a1a;
      border-top: 1px solid #2a2a2a;
      padding: 8px 0 env(safe-area-inset-bottom);
      z-index: 1000;
      height: 56px;
    }
    .bottom-nav a {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      color: #aaa;
      text-decoration: none;
      font-size: 11px;
    }
    .bottom-nav a.active {
      color: #6c5ce7;
    }
    .icon { font-size: 20px; }
  `]
})
export class AppComponent {}
