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
import type { ApiSenderType } from '@desktop-framework/api/api-sender';
import { shell } from 'electron';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { ExternalLink } from '/@/app/external-link.js';

vi.mock(import('electron'), () => ({ shell: { openExternal: vi.fn() } }) as unknown as typeof Electron);

const apiSender = { send: vi.fn() } as unknown as ApiSenderType;

let externalLink: ExternalLink;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(shell.openExternal).mockResolvedValue(undefined);
  externalLink = new ExternalLink(apiSender);
});

describe('trusted domains', () => {
  test.each([
    'https://podman-desktop.io',
    'https://www.podman-desktop.io',
    'https://podman.io',
    'https://docs.podman-desktop.io',
    'http://localhost:8080',
    'http://127.0.0.1',
  ])('opens %s without asking', async url => {
    await expect(externalLink.open(url)).resolves.toBeTruthy();

    expect(apiSender.send).not.toHaveBeenCalled();
    expect(shell.openExternal).toHaveBeenCalledWith(url);
  });
});

describe('other links', () => {
  test.each([
    'https://www.my-custom-domain.io',
    'https://evilpodman.io',
    'https://notlocalhost.com',
    'https://evilpodman-desktop.io',
    'https://podman.io.evil.com',
    'file:///foobar',
  ])('asks before opening %s', async url => {
    const result = externalLink.open(url);

    expect(apiSender.send).toHaveBeenCalledWith('showExternalLinkDialog:open', { id: 1, url });
    externalLink.onSelect(1, false);

    await expect(result).resolves.toBeFalsy();
    expect(shell.openExternal).not.toHaveBeenCalled();
  });

  test('opens the link when the user confirms', async () => {
    const result = externalLink.open('https://example.org');
    externalLink.onSelect(1, true);

    await expect(result).resolves.toBeTruthy();
    expect(shell.openExternal).toHaveBeenCalledWith('https://example.org');
  });

  test('matches each answer to its own request', async () => {
    const first = externalLink.open('https://first.example.org');
    const second = externalLink.open('https://second.example.org');
    externalLink.onSelect(2, true);
    externalLink.onSelect(1, false);

    await expect(first).resolves.toBeFalsy();
    await expect(second).resolves.toBeTruthy();
    expect(shell.openExternal).toHaveBeenCalledExactlyOnceWith('https://second.example.org');
  });
});

test('returns false for an empty url', async () => {
  await expect(externalLink.open('')).resolves.toBeFalsy();

  expect(apiSender.send).not.toHaveBeenCalled();
  expect(shell.openExternal).not.toHaveBeenCalled();
});

test('ignores an answer for an unknown request', () => {
  expect(() => externalLink.onSelect(42, true)).not.toThrow();
});
