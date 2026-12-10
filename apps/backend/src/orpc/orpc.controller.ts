import { Controller, Post, Req, Res, UseGuards , Logger } from '@nestjs/common';
import { implement } from '@orpc/server';
import { appContract } from '@ovds/contracts/router';
import { Request, Response } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

import { OrpcBackendHandler } from './orpc-backend-handler.service';


@Controller('rpc')
export class OrpcController {
  private readonly app: any;
  private readonly logger = new Logger('OrpcController');

  constructor(handler: OrpcBackendHandler) {
    this.app = implement(appContract, handler.appContract as any);
  }

  // Authentication is mandatory on this surface. It previously used a
  // pass-all guard while the global PermissionsGuard short-circuits whenever a
  // handler carries no @Permissions metadata (which this one does not), so
  // every procedure below was reachable anonymously — including full CRUD over
  // customers, invoices, bank transactions and the role→app permission maps.
  //
  // JwtAuthGuard populates req.user from the verified JWT, which the handlers
  // use for both authorization and tenant scoping. The frontend oRPC client
  // already sends `Authorization: Bearer <token>` and `credentials: 'include'`
  // (apps/frontend/src/lib/orpc.ts:77-78, 97-102), so authenticated callers
  // are unaffected.
  //
  // `auth.login` is the one procedure that must work without a token; it now
  // verifies credentials itself before minting a session.
  @Post()
  @UseGuards(JwtAuthGuard)
  async handle(@Req() req: Request, @Res() res: Response) {
    try {
      const result = await this.app.handle({
        request: req,
        context: { request: req, user: req.user ?? null },
      });
      res.status(result.status).json(result.body);
    } catch (err: any) {
      // Log the detail server-side with a correlation id; never return the raw
      // message, which can disclose model names, columns or connection details
      // to an unauthenticated caller.
      const correlationId = `rpc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      this.logger.error(`oRPC handler error [${correlationId}]`, err?.stack ?? err);
      res.status(500).json({ error: 'Internal server error', correlationId });
    }
  }
}
