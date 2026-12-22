import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAlbum } from '@src/ui/album';

const photo = new Blob(['photo'], { type: 'image/jpeg' });
const picture = { toBlob: (done: BlobCallback) => done(photo) };

function publishedPage(save: (() => Promise<unknown>) | undefined): void {
  vi.stubGlobal('window', { claude: { use: async () => (save ? { save } : null) } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('album', () => {
  it('downloads through a link on an ordinary page', async () => {
    const link = { href: '', download: '', click: vi.fn() };
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', { createElement: () => link });
    const album = createAlbum();
    expect(album.open).toBe(true);
    expect(await album.keep(picture)).toBe(true);
    expect(link.click).toHaveBeenCalledOnce();
    expect(link.download).toBe('houle.jpg');
  });

  it('goes through the host of a published page', async () => {
    const save = vi.fn(async () => ({ status: 'saved' }));
    publishedPage(save);
    const album = createAlbum();
    expect(album.open).toBe(false);
    await vi.waitFor(() => expect(album.open).toBe(true));
    expect(await album.keep(picture)).toBe(true);
    expect(save).toHaveBeenCalledWith({ filename: 'houle.jpg', data: photo });
  });

  it('stays closed where the host saves nothing', async () => {
    publishedPage(undefined);
    const album = createAlbum();
    await Promise.resolve();
    expect(album.open).toBe(false);
    expect(await album.keep(picture)).toBe(false);
  });

  it.each([
    ['declined', true],
    ['rate_limited', true],
    ['unavailable', false],
  ])('after %s, still offers the picture: %s', async (code, open) => {
    publishedPage(() => Promise.reject({ code }));
    const album = createAlbum();
    await vi.waitFor(() => expect(album.open).toBe(true));
    expect(await album.keep(picture)).toBe(false);
    expect(album.open).toBe(open);
  });
});
