interface Downloads {
  save(file: { filename: string; data: Blob }): Promise<unknown>;
}

declare global {
  interface Window {
    // Only on a page published with Claude, where a link cannot download anything.
    claude?: { use(name: 'downloads'): Promise<Downloads | null> };
  }
}

// Gives the picture of a ride to the player as a file.
export interface Album {
  // False where files cannot be saved, and until the host of the page has answered.
  readonly open: boolean;
  // Resolves to whether the picture was saved.
  keep(picture: Pick<HTMLCanvasElement, 'toBlob'>): Promise<boolean>;
}

async function download(data: Blob): Promise<void> {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(data);
  link.download = 'houle.jpg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// The player closed the question, or it is still on the screen.
function isUndecided(error: unknown): boolean {
  if (typeof error !== 'object' || !error || !('code' in error)) return false;
  return error.code === 'declined' || error.code === 'rate_limited';
}

export function createAlbum(): Album {
  let save: ((data: Blob) => Promise<unknown>) | undefined = window.claude ? undefined : download;
  void window.claude?.use('downloads').then((downloads) => {
    if (downloads) save = (data) => downloads.save({ filename: 'houle.jpg', data });
  });

  return {
    get open() {
      return save !== undefined;
    },
    async keep(picture) {
      const data = await new Promise<Blob | null>((resolve) =>
        picture.toBlob(resolve, 'image/jpeg'),
      );
      if (!data || !save) return false;
      try {
        await save(data);
        return true;
      } catch (error) {
        if (!isUndecided(error)) save = undefined;
        return false;
      }
    },
  };
}
