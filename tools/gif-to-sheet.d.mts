export interface ManifestEntry {
  url: string;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  frameRate: number;
  durations: number[];
}
export function convertGif(inputPath: string, outDir: string): Promise<ManifestEntry>;
