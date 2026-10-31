import { Component, OnInit, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-messaging',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="messaging-app">
      <!-- Chat list (left) -->
      <div class="chat-list" [class.hidden-mobile]="selectedChat && !showList">
        <div class="list-header">
          <h2>Chats</h2>
          <div class="icons">
            <span class="icon">🔍</span>
            <span class="icon">🔔</span>
          </div>
        </div>
        <div class="stories">
          <div class="story add">+</div>
          <div class="story" *ngFor="let s of stories">{{ s }}</div>
        </div>
        <div class="chats">
          <div class="chat-item" *ngFor="let chat of chats" (click)="selectChat(chat)" [class.active]="selectedChat === chat">
            <div class="avatar" [style.background]="chat.color">{{ chat.initial }}</div>
            <div class="chat-info">
              <div class="name">{{ chat.name }}</div>
              <div class="preview">{{ chat.preview }}</div>
            </div>
            <div class="meta">
              <div class="time">{{ chat.time }}</div>
              <div class="badge" *ngIf="chat.unread">{{ chat.unread }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Conversation (right) -->
      <div class="conversation" *ngIf="selectedChat || !isMobile">
        <div class="conv-header">
          <button class="back" *ngIf="isMobile" (click)="showList = true; selectedChat = null">←</button>
          <div class="avatar" [style.background]="selectedChat?.color || '#555'">{{ selectedChat?.initial || 'M' }}</div>
          <div class="header-info">
            <div class="name">{{ selectedChat?.name || 'Minerva Course' }}</div>
            <div class="status">Presenting</div>
          </div>
          <div class="header-icons">⋯</div>
        </div>
        <div class="messages" #scrollMe>
          <div class="date-sep">Today</div>
          <div *ngFor="let msg of messages" class="msg-row" [class.sent]="msg.type === 'user'">
            <div class="bubble" [ngClass]="msg.type">
              {{ msg.text || msg.q || 'Quiz' }}
              <span class="msg-time">{{ msg.time || '' }}</span>
            </div>
          </div>
        </div>
        <div class="input-bar">
          <input [(ngModel)]="command" (keyup.enter)="sendCommand()" placeholder="present / pause / resume" />
          <button (click)="sendCommand()">➤</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .messaging-app {
      display: flex;
      height: calc(100vh - 50px);
      background: #121212;
      color: #e0e0e0;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .chat-list {
      width: 320px;
      border-right: 1px solid #2a2a2a;
      display: flex;
      flex-direction: column;
      background: #1a1a1a;
    }
    .list-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px;
      border-bottom: 1px solid #2a2a2a;
    }
    .stories {
      display: flex;
      gap: 12px;
      padding: 12px 16px;
      overflow-x: auto;
      border-bottom: 1px solid #2a2a2a;
    }
    .story {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: #333;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
    }
    .story.add { background: #6c5ce7; }
    .chats { flex: 1; overflow-y: auto; }
    .chat-item {
      display: flex;
      align-items: center;
      padding: 12px 16px;
      gap: 12px;
      cursor: pointer;
      border-bottom: 1px solid #222;
    }
    .chat-item:hover, .chat-item.active { background: #252525; }
    .avatar {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      color: white;
      flex-shrink: 0;
    }
    .chat-info { flex: 1; min-width: 0; }
    .name { font-weight: 600; }
    .preview { font-size: 13px; color: #aaa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .meta { text-align: right; font-size: 12px; color: #888; }
    .badge {
      background: #6c5ce7;
      color: white;
      border-radius: 10px;
      padding: 2px 6px;
      font-size: 11px;
      margin-top: 4px;
      display: inline-block;
    }
    .conversation {
      flex: 1;
      display: flex;
      flex-direction: column;
      background: #121212;
    }
    .conv-header {
      display: flex;
      align-items: center;
      padding: 12px 16px;
      border-bottom: 1px solid #2a2a2a;
      gap: 12px;
      background: #1a1a1a;
    }
    .back { background: none; border: none; color: #e0e0e0; font-size: 18px; cursor: pointer; }
    .header-info { flex: 1; }
    .status { font-size: 12px; color: #888; }
    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .date-sep { text-align: center; font-size: 12px; color: #666; margin: 8px 0; }
    .msg-row { display: flex; }
    .msg-row.sent { justify-content: flex-end; }
    .bubble {
      max-width: 70%;
      padding: 10px 14px;
      border-radius: 18px;
      position: relative;
      word-wrap: break-word;
    }
    .sentence, .system, .quiz, .end { background: #2a2a2a; }
    .user { background: #6c5ce7; color: white; }
    .msg-time { display: block; font-size: 11px; color: #aaa; text-align: right; margin-top: 4px; }
    .input-bar {
      display: flex;
      padding: 12px 16px;
      background: #1a1a1a;
      border-top: 1px solid #2a2a2a;
      gap: 8px;
    }
    .input-bar input {
      flex: 1;
      padding: 12px 16px;
      border: none;
      border-radius: 24px;
      background: #2a2a2a;
      color: #e0e0e0;
      outline: none;
    }
    .input-bar button {
      background: #6c5ce7;
      color: white;
      border: none;
      border-radius: 50%;
      width: 44px;
      height: 44px;
      cursor: pointer;
      font-size: 18px;
    }
    @media (max-width: 768px) {
      .chat-list.hidden-mobile { display: none; }
      .conversation { width: 100%; }
    }
  `]
})
export class MessagingComponent implements OnInit, AfterViewChecked {
  @ViewChild('scrollMe') private messagesContainer!: ElementRef;
  messages: any[] = [];
  command = '';
  private socket!: Socket;
  chats: any[] = [
    { name: 'Current Course', preview: 'Type present to start', time: 'now', unread: 0, initial: 'C', color: '#6c5ce7' }
  ];
  stories = ['H', 'L', 'A', 'Z'];
  selectedChat: any = this.chats[0];
  showList = true;
  isMobile = window.innerWidth < 768;

  private get apiBase() {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.socket = io(this.apiBase);
    this.socket.on('message', (msg: any) => {
      msg.time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      this.messages.push(msg);
    });
  }

  ngAfterViewChecked() {
    try {
      this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight;
    } catch {}
  }

  selectChat(chat: any) {
    this.selectedChat = chat;
    this.showList = false;
  }

  sendCommand() {
    const cmd = this.command.trim();
    if (!cmd) return;
    this.socket.emit('command', cmd);
    this.messages.push({ type: 'user', text: cmd, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    this.command = '';
  }
}
