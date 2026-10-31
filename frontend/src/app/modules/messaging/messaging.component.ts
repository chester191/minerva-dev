import { Component, OnInit, ViewChild, ElementRef, AfterViewChecked, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-messaging',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="profile-gate" *ngIf="!profile">
      <h2>Profile</h2>
      <p>Use the same name on your phone and this PC. The chats follow that name.</p>
      <button class="profile-pick" *ngFor="let p of profiles" (click)="chooseProfile(p)">{{ p.name }}</button>
      <input [(ngModel)]="profileName" (keyup.enter)="createProfile()" placeholder="Your name" />
      <button class="go" (click)="createProfile()">Continue</button>
      <p class="err" *ngIf="profileError">{{ profileError }}</p>
    </div>

    <div class="messaging-app" *ngIf="profile" [class.view-list]="showList" [class.view-chat]="!showList">
      <div class="chat-list">
        <div class="list-header">
          <div>
            <h2>Chats</h2>
            <button class="who" (click)="switchProfile()">{{ profile.name }}</button>
          </div>
          <label class="toggle">
            <input type="checkbox" [ngModel]="multiMode" (ngModelChange)="onMode($event)" />
            Multi
          </label>
        </div>
        <div class="chats">
          <div class="chat-item" *ngFor="let chat of visibleChats" (click)="selectChat(chat)" [class.active]="selectedChat?.id === chat.id">
            <div class="avatar" [style.background]="chat.color">{{ chat.initial }}</div>
            <div class="chat-info">
              <div class="name">{{ chat.name }}</div>
              <div class="preview">{{ chat.preview }}</div>
            </div>
            <button class="x" (click)="remove(chat, $event)">×</button>
          </div>
          <div class="empty" *ngIf="!chats.length">Upload a PDF in Courses, then it shows up here.</div>
        </div>
        <button class="panel-btn open-chat" *ngIf="selectedChat" (click)="showChat()">Open {{ selectedChat.name }}</button>
      </div>

      <div class="conversation">
        <div class="conv-header">
          <button class="panel-btn" (click)="showChatList()">Chats</button>
          <div class="avatar" [style.background]="selectedChat?.color || '#555'">{{ selectedChat?.initial || 'M' }}</div>
          <div class="header-info">
            <div class="name">{{ selectedChat?.name || 'Pick a course' }}</div>
            <div class="status">{{ status }}</div>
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
    :host { display: flex; flex: 1; min-height: 0; width: 100%; }
    .profile-gate {
      flex: 1; display: flex; flex-direction: column; gap: 12px;
      padding: 24px 16px; background: #121212; color: #e0e0e0;
    }
    .profile-gate h2 { margin: 0; }
    .profile-gate p { margin: 0; color: #aaa; }
    .profile-gate input {
      padding: 14px 16px; border: none; border-radius: 12px;
      background: #2a2a2a; color: #eee; font-size: 16px;
    }
    .profile-pick, .go {
      padding: 14px 16px; border-radius: 12px; border: none;
      background: #2a2a2a; color: white; text-align: left; font-size: 16px; cursor: pointer;
    }
    .go { background: #6c5ce7; text-align: center; }
    .err { color: #e07070; }
    .messaging-app { display: flex; flex: 1; min-height: 0; width: 100%; background: #121212; color: #e0e0e0; }
    .chat-list { width: 320px; border-right: 1px solid #2a2a2a; display: flex; flex-direction: column; background: #1a1a1a; flex-shrink: 0; min-height: 0; }
    .list-header, .conv-header { display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid #2a2a2a; background: #1a1a1a; gap: 12px; flex-shrink: 0; }
    .list-header h2 { margin: 0; font-size: 20px; }
    .who { background: none; border: none; color: #8e80f0; padding: 0; cursor: pointer; font-size: 13px; }
    .toggle { margin-left: auto; font-size: 13px; color: #aaa; display: flex; align-items: center; gap: 6px; }
    .chats { flex: 1; overflow-y: auto; min-height: 0; }
    .chat-item { display: flex; align-items: center; padding: 12px 16px; gap: 12px; cursor: pointer; border-bottom: 1px solid #222; }
    .chat-item:hover, .chat-item.active { background: #252525; }
    .avatar { width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 600; color: white; flex-shrink: 0; }
    .chat-info, .header-info { flex: 1; min-width: 0; }
    .name { font-weight: 600; }
    .preview, .status { font-size: 13px; color: #aaa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .x { background: none; border: none; color: #e07070; font-size: 22px; cursor: pointer; line-height: 1; }
    .empty { padding: 24px 16px; color: #888; font-size: 14px; }
    .conversation { flex: 1; display: flex; flex-direction: column; background: #121212; min-width: 0; min-height: 0; }
    .messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
    .date-sep { text-align: center; font-size: 12px; color: #666; margin: 8px 0; }
    .msg-row { display: flex; }
    .msg-row.sent { justify-content: flex-end; }
    .bubble { max-width: 75%; padding: 10px 14px; border-radius: 18px; word-wrap: break-word; }
    .sentence, .system, .quiz, .end { background: #2a2a2a; }
    .user { background: #6c5ce7; color: white; }
    .msg-time { display: block; font-size: 11px; color: #aaa; text-align: right; margin-top: 4px; }
    .input-bar { display: flex; padding: 12px 16px; background: #1a1a1a; border-top: 1px solid #2a2a2a; gap: 8px; flex-shrink: 0; }
    .input-bar input { flex: 1; padding: 12px 16px; border: none; border-radius: 24px; background: #2a2a2a; color: #e0e0e0; outline: none; font-size: 16px; }
    .input-bar button { background: #6c5ce7; color: white; border: none; border-radius: 50%; width: 44px; height: 44px; cursor: pointer; font-size: 18px; }
    .panel-btn {
      background: #2a2a2a; color: white; border: none; border-radius: 16px;
      padding: 8px 12px; cursor: pointer; flex-shrink: 0;
    }
    .open-chat { margin: 12px; }
    .view-chat .chat-list { display: none; }
    @media (min-width: 801px) {
      .view-chat .chat-list { display: none; }
      .open-chat { display: none; }
    }
    @media (max-width: 800px) {
      .messaging-app { position: relative; }
      .chat-list, .conversation { position: absolute; inset: 0; width: 100%; }
      .view-list .conversation { display: none; }
      .view-chat .chat-list { display: none; }
      .view-chat .conversation, .view-list .chat-list { display: flex; }
    }
  `]
})
export class MessagingComponent implements OnInit, AfterViewChecked {
  @ViewChild('scrollMe') private messagesContainer!: ElementRef;
  messages: any[] = [];
  command = '';
  status = 'No chat open';
  profileName = '';
  profileError = '';
  profiles: any[] = [];
  profile: any = null;
  private socket!: Socket;
  private pendingCourseId: string | null = null;
  chats: any[] = [];
  selectedChat: any = null;
  showList = true;
  isMobile = window.matchMedia('(max-width: 800px)').matches;
  multiMode = false;

  constructor(private api: ApiService, private route: ActivatedRoute) {}

  get visibleChats() {
    if (this.multiMode) return this.chats;
    return this.selectedChat ? [this.selectedChat] : this.chats.slice(0, 1);
  }

  @HostListener('window:resize')
  onResize() {
    this.isMobile = window.matchMedia('(max-width: 800px)').matches;
  }

  ngOnInit() {
    this.pendingCourseId = this.route.snapshot.queryParamMap.get('course');
    const saved = localStorage.getItem('minerva-profile-id');
    this.api.getProfiles().subscribe({
      next: (rows: any) => {
        this.profiles = Array.isArray(rows) ? rows : [];
        const found = saved ? this.profiles.find(p => String(p.id) === saved) : null;
        if (found) this.chooseProfile(found);
      },
      error: () => { this.profileError = 'Could not load profiles. Is the backend running?'; }
    });
  }

  createProfile() {
    const name = this.profileName.trim();
    if (!name) return;
    this.profileError = '';
    this.api.saveProfile(name).subscribe({
      next: (p: any) => this.chooseProfile(p),
      error: (err: any) => { this.profileError = err?.error?.error || 'Could not save profile'; }
    });
  }

  chooseProfile(p: any) {
    if (!p?.id) return;
    this.profile = p;
    this.profileName = p.name;
    localStorage.setItem('minerva-profile-id', String(p.id));
    localStorage.setItem('minerva-profile-name', p.name);
    this.startChat();
  }

  switchProfile() {
    if (this.socket) this.socket.disconnect();
    this.profile = null;
    this.selectedChat = null;
    this.chats = [];
    this.showList = true;
    localStorage.removeItem('minerva-profile-id');
    this.api.getProfiles().subscribe({
      next: (rows: any) => { this.profiles = Array.isArray(rows) ? rows : []; }
    });
  }

  showChatList() { this.showList = true; }
  showChat() { if (this.selectedChat) this.showList = false; }

  private startChat() {
    this.api.getSettings(this.profile.id).subscribe({
      next: (s: any) => { this.multiMode = !!s?.multiMode; },
      error: () => { this.multiMode = localStorage.getItem('minerva-multi-mode') === 'true'; }
    });

    this.api.getCourses().subscribe({
      next: (res: any) => {
        const list = Array.isArray(res) ? res : (res?.courses || []);
        this.chats = list.map((c: any) => this.toChat(c));
        this.openInitial();
      },
      error: (err: any) => {
        this.status = 'Could not load courses';
        this.messages = [{ type: 'system', text: err?.error?.error || err?.message || 'Course list failed', time: '' }];
      }
    });

    if (this.socket) this.socket.disconnect();
    this.socket = io(this.api.apiBase);
    this.socket.on('connect', () => {
      this.socket.emit('identify', String(this.profile.id));
      if (this.selectedChat) this.socket.emit('selectCourse', String(this.selectedChat.id));
    });
    this.socket.on('settings', (s: any) => { this.multiMode = !!s?.multiMode; });
    this.socket.on('courseList', (list: any[]) => {
      if (!Array.isArray(list)) return;
      const selectedId = this.selectedChat ? String(this.selectedChat.id) : '';
      this.chats = list.map(c => this.toChat(c));
      if (selectedId && !this.chats.some(c => String(c.id) === selectedId)) {
        this.selectedChat = null;
        this.showList = true;
        this.status = 'Pick a course';
      }
    });
    this.socket.on('missing-course', (info: any) => this.forgetCourse(info?.courseId));
    this.socket.on('history', (msgs: any[]) => this.showMessages(msgs));
    this.socket.on('message', (msg: any) => {
      msg.time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      this.messages = [...this.messages, msg];
    });
    this.socket.on('connect_error', (err: any) => {
      this.status = 'Live stream offline';
      if (!this.messages.length) {
        this.messages = [{ type: 'system', text: 'Socket failed: ' + (err?.message || 'connect_error'), time: '' }];
      }
    });
  }

  private toChat(c: any) {
    const title = c.title || c.name || 'Course';
    return {
      id: String(c.id),
      name: title,
      preview: c.current_index != null ? `At sentence ${Number(c.current_index) + 1}` : 'Tap to open',
      time: '',
      initial: String(title)[0]?.toUpperCase() || 'C',
      color: '#6c5ce7'
    };
  }

  private openInitial() {
    if (this.isMobile) {
      this.showList = true;
      return;
    }
    if (this.selectedChat || !this.chats.length) return;
    const wanted = this.pendingCourseId
      ? this.chats.find(c => String(c.id) === String(this.pendingCourseId))
      : null;
    if (wanted || this.pendingCourseId) this.selectChat(wanted || this.chats[0]);
  }

  private forgetCourse(courseId: any) {
    const id = String(courseId || '');
    this.chats = this.chats.filter(c => String(c.id) !== id);
    if (String(this.selectedChat?.id) !== id) return;
    this.selectedChat = null;
    this.showList = true;
    this.status = 'Course not in database';
    this.messages = [{ type: 'system', text: 'That course is not in the database. Open one from the list, or upload it again.', time: '' }];
  }

  private showMessages(msgs: any[]) {
    const mapped = (msgs || []).map(m => ({
      ...m,
      time: m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
    }));
    this.messages = mapped.length
      ? mapped
      : [{ type: 'system', text: 'Chat open. Type present to start.', time: '' }];
    this.status = 'Ready';
  }

  onMode(value: boolean) {
    this.multiMode = value;
    localStorage.setItem('minerva-multi-mode', value ? 'true' : 'false');
    this.api.saveSettings(this.profile.id, value).subscribe({
      error: (err: any) => {
        this.messages = [...this.messages, {
          type: 'system',
          text: 'Could not save Multi setting: ' + (err?.error?.error || err?.message || 'failed'),
          time: ''
        }];
      }
    });
  }

  ngAfterViewChecked() {
    try {
      this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight;
    } catch {}
  }

  selectChat(chat: any) {
    if (!chat?.id) return;
    this.selectedChat = chat;
    this.showList = false;
    this.status = 'Opening…';
    this.messages = [{ type: 'system', text: 'Opening ' + chat.name + '…', time: '' }];
    this.api.getThread(String(chat.id), this.profile.id).subscribe({
      next: (res: any) => this.showMessages(res?.messages || []),
      error: (err: any) => {
        if (err?.status === 404) {
          this.forgetCourse(chat.id);
          return;
        }
        this.status = 'Could not open';
        this.messages = [{
          type: 'system',
          text: err?.error?.error || err?.message || 'Open failed',
          time: ''
        }];
      }
    });
    if (this.socket?.connected) this.socket.emit('selectCourse', String(chat.id));
  }

  remove(chat: any, event: Event) {
    event.stopPropagation();
    if (!chat?.id || !confirm('Delete this PDF and its chat?')) return;
    this.api.deleteCourse(chat.id).subscribe({
      next: () => {
        this.chats = this.chats.filter(c => c.id !== chat.id);
        if (this.selectedChat?.id === chat.id) {
          this.selectedChat = null;
          this.showList = true;
          this.status = 'No chat open';
        }
      },
      error: () => {
        this.messages = [...this.messages, { type: 'system', text: 'Delete failed', time: '' }];
      }
    });
  }

  sendCommand() {
    const cmd = this.command.trim();
    if (!cmd || !this.selectedChat) return;
    this.socket.emit('command', cmd);
    this.messages = [...this.messages, {
      type: 'user',
      text: cmd,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }];
    this.command = '';
  }
}
