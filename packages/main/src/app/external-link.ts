/**********************************************************************
 * Copyright (C) 2026 Red Hat, Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * SPDX-License-Identifier: Apache-2.0
 ***********************************************************************/
import { ApiSenderType } from '@desktop-framework/api/api-sender';
import { shell } from 'electron';
import { inject, injectable } from 'inversify';

/**
 * Opens external links: trusted domains are opened directly, the user is asked to confirm the others.
 */
@injectable()
export class ExternalLink {
  private static readonly TRUSTED_DOMAINS = ['podman-desktop.io', 'podman.io', 'localhost', '127.0.0.1'];

  private lastId = 0;
  private pending = new Map<number, (open: boolean) => void>();

  constructor(
    @inject(ApiSenderType)
    private readonly apiSender: ApiSenderType,
  ) {}

  public async open(url: string): Promise<boolean> {
    if (!url) {
      return false;
    }

    // if url is a known domain, open it directly
    const urlObject = new URL(url);
    const skipConfirmationUrl = ExternalLink.TRUSTED_DOMAINS.some(
      domain => urlObject.hostname === domain || urlObject.hostname.endsWith(`.${domain}`),
    );

    if (skipConfirmationUrl) {
      await shell.openExternal(url);
      return true;
    }

    const confirmed = await this.showDialog(url);
    if (confirmed) {
      await shell.openExternal(url);
    }
    return confirmed;
  }

  protected async showDialog(url: string): Promise<boolean> {
    const id = ++this.lastId;
    const { promise, resolve } = Promise.withResolvers<boolean>();
    this.pending.set(id, resolve);
    this.apiSender.send('showExternalLinkDialog:open', { id, url });
    return promise;
  }

  /**
   * Called with the user's answer to the dialog request `id`.
   */
  onSelect(id: number, open: boolean): void {
    this.pending.get(id)?.(open);
    this.pending.delete(id);
  }
}
