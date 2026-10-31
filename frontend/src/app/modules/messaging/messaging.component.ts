import { Component, OnInit, ViewChild, ElementRef, AfterViewChecked, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-messaging',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="messaging-app">
      <!-- Chat list -->
      <div class="chat-list" [class.mobile-hidden]="isMobile && selectedChat">
        <div class="list-header">
          <h2>Chats</h2>
          <label class="toggle">
            <input type="checkbox" [(ngModel)]="multiMode" (change)="saveMode()" />
            Multi
          </label>
        </div>
        <div class="stories">
          <div class="story add">+</div>
          <div class="story" *ngFor="let s of stories">{{ s }}</div>
        </div>
        <div class="chats">
          <div class="chat-item" *ngFor="let chat of visibleChats" (click)="selectChat(chat)" [class.active]="selectedChat?.id === chat.id">
            <div class="avatar" [style.background]="chat.color">{{ chat.initial }}</div>
            <div class="chat-info">
              <div class="name">{{ chat.name }}</div>
              <div class="preview">{{ chat.preview }}</div>
            </div>
            <div class="meta">
              <div class="time">{{ chat.time }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Conversation -->
      <div class="conversation" [class.mobile-hidden]="isMobile && !selectedChat">
        <div class="conv-header">
          <button class="back" *ngIf="isMobile" (click)="deselect()">←</button>
          <div class="avatar" [style.background]="selectedChat?.color || '#555'">{{ selectedChat?.initial || 'M' }}</div>
          <div class="header-info">
            <div class="name">{{ selectedChat?.name || 'Minerva Course' }}</div>
            <div class="status">Presenting</div>
          </div>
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
      height: 100%;
      background: #121212;
      color: #e0e0e0;
    }
    .chat-list {
      width: 320px;
      border-right: 1px solid #2a2a2a;
      display: flex;
      flex-direction: column;
      background: #1a1a1a;
      flex-shrink: 0;
    }
    .list-header, .conv-header {
      display: flex;
      align-items: center;
      padding: 12px 16px;
      border-bottom: 1px solid #2a2a2a;
      background: #1a1a1a;
      gap: 12px;
    }
    .toggle { margin-left: auto; font-size: 13px; color: #aaa; }
    .stories {
      display: flex;
      gap: 12px;
      padding: 12px 16px;
      overflow-x: auto;
      border-bottom: 1px solid #2a2a2a;
    }
    .story {
      width: 48px; height: 48px; border-radius: 50%;
      background: #333; display: flex; align-items: center; justify-content: center; font-size: 12px;
    }
    .story.add { background: #6c5ce7; }
    .chats { flex: 1; overflow-y: auto; }
    .chat-item {
      display: flex; align-items: center; padding: 12px 16px; gap: 12px; cursor: pointer;
      border-bottom: 1px solid #222;
    }
    .chat-item:hover, .chat-item.active { background: #252525; }
    .avatar {
      width: 40px; height: 40px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-weight: 600; color: white; flex-shrink: 0;
    }
    .chat-info { flex: 1; min-width: 0; }
    .name { font-weight: 600; }
    .preview { font-size: 13px; color: #aaa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .conversation {
      flex: 1; display: flex; flex-direction: column; background: #121212;
    }
    .messages {
      flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 8px;
    }
    .date-sep { text-align: center; font-size: 12px; color: #666; margin: 8px 0; }
    .msg-row { display: flex; }
    .msg-row.sent { justify-content: flex-end; }
    .bubble {
      max-width: 75%; padding: 10px 14px; border-radius: 18px; word-wrap: break-word;
    }
    .sentence, .system, .quiz, .end { background: #2a2a2a; }
    .user { background: #6c5ce7; color: white; }
    .msg-time { display: block; font-size: 11px; color: #aaa; text-align: right; margin-top: 4px; }
    .input-bar {
      display: flex; padding: 12px 16px; background: #1a1a1a; border-top: 1px solid #2a2a2a; gap: 8px;
    }
    .input-bar input {
      flex: 1; padding: 12px 16px; border: none; border-radius: 24px;
      background: #2a2a2a; color: #e0e0e0; outline: none;
    }
    .input-bar button {
      background: #6c5ce7; color: white; border: none; border-radius: 50%;
      width: 44px; height: 44px; cursor: pointer; font-size: 18px;
    }
    .back { background: none; border: none; color: #e0e0e0; font-size: 18px; cursor: pointer; }
    @media (max-width: 768px) {
      .chat-list, .conversation { width: 100%; }
      .mobile-hidden { display: none !important; }
      .messaging-app { height: 100%; }
    }
  `]
})
export class MessagingComponent implements OnInit, AfterViewChecked {
  @ViewChild('scrollMe') private messagesContainer!: ElementRef;
  messages: any[] = [];
  command = '';
  private socket!: Socket;
  private clientId: string = '';
  chats: any[] = [];
  stories = ['H', 'L', 'A', 'Z'];
  selectedChat: any = null;
  isMobile = window.innerWidth < 768;
  multiMode = localStorage.getItem('minerva-multi-mode') !== 'false';

  constructor(private api: ApiService) {}

  get visibleChats() {
    if (this.multiMode) return this.chats;
    return this.selectedChat ? [this.selectedChat] : this.chats.slice(0, 1);
  }

  @HostListener('window:resize')
  onResize() {
    this.isMobile = window.innerWidth < 768;
  }

  ngOnInit() {
    this.clientId = localStorage.getItem('minerva-client-id') || crypto.randomUUID();
    localStorage.setItem('minerva-client-id', this.clientId);

    this.socket = io(this.api.apiBase);
    this.socket.on('connect', () => {
      this.socket.emit('identify', this.clientId);
    });
    this.socket.on('courseList', (list: any[]) => {
      this.chats = list.map(c => ({
        id: c.id,
        name: c.title || 'Course',
        preview: c.current_index != null ? `At sentence ${c.current_index + 1}` : 'Not started',
        time: c.updated_at ? new Date(c.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
        initial: (c.title || 'C')[0].toUpperCase(),
        color: '#6c5ce7'
      }));
      if (!this.selectedChat && this.chats.length) {
        this.selectChat(this.chats[0]);
      }
    });
    this.socket.on('history', (msgs: any[]) => {
      this.messages = msgs.map(m => ({
        ...m,
        time: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }));
    });
    this.socket.on('message', (msg: any) => {
      msg.time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      this.messages.push(msg);
    });
  }

  saveMode() {
    localStorage.setItem('minerva-multi-mode', String(this.multiMode));
  }

  ngAfterViewChecked() {
    try {
      this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight;
    } catch {}
  }

  selectChat(chat: any) {
    this.selectedChat = chat;
    this.messages = [];
    this.socket.emit('selectCourse', chat.id);
  }

  deselect() {
    this.selectedChat = null;
  }

  sendCommand() {
    const cmd = this.command.trim();
    if (!cmd) return;
    this.socket.emit('command', cmd);
    this.messages.push({ type: 'user', text: cmd, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    this.command = '';
  }
}
