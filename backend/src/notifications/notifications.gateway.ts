import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { resolveJwtSecret } from '../auth/jwt-secret.util';

const allowedWsOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : [process.env.FRONTEND_URL || 'http://localhost:3000'];

@WebSocketGateway({
  cors: {
    origin: allowedWsOrigins,
    credentials: true,
  },
  namespace: '/notifications',
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server: Server;

  // Track connected users: userId -> Set of socket IDs
  private userSockets = new Map<string, Set<string>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    // Clean up socket mapping
    for (const [userId, sockets] of this.userSockets.entries()) {
      if (sockets.has(client.id)) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.userSockets.delete(userId);
        }
        break;
      }
    }
  }

  @SubscribeMessage('authenticate')
  async handleAuthenticate(client: Socket, payload: { token?: string; userId?: string }) {
    const token =
      payload?.token ||
      (client.handshake.auth?.token as string | undefined) ||
      this.extractCookieToken(client.handshake.headers.cookie);

    if (!token) {
      client.emit('authenticated', { success: false, error: 'Authentication token required' });
      return;
    }

    try {
      const secret = resolveJwtSecret(this.configService);
      const decoded = await this.jwtService.verifyAsync(token, { secret });
      const userId = decoded?.sub as string | undefined;
      if (!userId) {
        client.emit('authenticated', { success: false, error: 'Invalid authentication token' });
        return;
      }

      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);
      client.join(`user:${userId}`);
      this.logger.log(`User ${userId} authenticated on socket ${client.id}`);
      client.emit('authenticated', { success: true, userId });
    } catch {
      client.emit('authenticated', { success: false, error: 'Invalid or expired authentication token' });
    }
  }

  private extractCookieToken(cookieHeader?: string): string | null {
    if (!cookieHeader) return null;
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const [key, ...rest] = part.trim().split('=');
      if (key === 'lifepilot_session') {
        return decodeURIComponent(rest.join('='));
      }
    }
    return null;
  }

  /**
   * Broadcast a notification to a specific user across all their connected devices/tabs
   */
  sendNotificationToUser(userId: string, notification: any) {
    try {
      if (this.server) {
        this.server.to(`user:${userId}`).emit('notification', notification);
        this.logger.log(`Dispatched real-time notification to user:${userId} (${notification.title})`);
      }
    } catch (err: any) {
      this.logger.warn(`Failed to dispatch websocket notification: ${err.message}`);
    }
  }
}
