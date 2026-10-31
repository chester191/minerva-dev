import { Component, OnInit, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="chat">
      <div class="messages" #scrollMe>
        <div *ngFor="let msg of messages" [ngClass]="msg.type" class="bubble">
          {{ msg.text || msg.q }}
        </div>
      </div>
      <div class="input-bar">
        <input [(ngModel)]="command" (keyup.enter)="sendCommand()" placeholder="present / pause / resume" />
        <button (click)="sendCommand()">Send</button>
      </div>
    </div>
  `,
  styles: [`
    .chat { display: flex; flex-direction: column; height: 100%; }
    .messages { flex: 1; overflow-y: auto; padding: 12px; }
    .bubble { max-width: 80%; margin: 6px 0; padding: 10px 14px; border-radius: 12px; }
    .sentence { background: #2a2a2a; }
    .user { background: #005c4b; margin-left: auto; }
    .system { background: #333; }
    .input-bar { display: flex; padding: 10px; background: #1e1e1e; }
    .input-bar input { flex: 1; padding: 12px; border: none; border-radius: 20px; background: #2a2a2a; color: white; }
    .input-bar button { margin-left: 8px; padding: 12px 16px; background: #005c4b; color: white; border: none; border-radius: 20px; }
  `]
})
export class ChatComponent implements OnInit, AfterViewChecked {
  @ViewChild('scrollMe') private messagesContainer!: ElementRef;
  messages: any[] = [];
  command = '';
  private socket!: Socket;

  ngOnInit() {
    this.socket = io('http://localhost:3000');
    this.socket.on('message', (msg: any) => {
      this.messages.push(msg);
      setTimeout(() => this.scrollToBottom(), 50);
    });
  }

  ngAfterViewChecked() { this.scrollToBottom(); }

  scrollToBottom() {
    try { this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight; } catch {}
  }

  sendCommand() {
    if (!this.command.trim()) return;
    this.socket.emit('command', this.command);
    this.messages.push({ type: 'user', text: this.command });
    this.command = '';
  }
}
