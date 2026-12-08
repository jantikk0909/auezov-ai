import { publicPath } from "@/lib/browser/visitor";
interface RoomDesign {
  walls: string;
  floor: string;
  trim: string;
  light: string;
  artwork: string;
  artworkWidth: number;
  artworkHeight: number;
  artworkIsIllustration?: boolean;
}

const roomDesigns: Record<string, RoomDesign> = {
  omirbayan: {
    walls: "#263642", floor: "#393027", trim: "#d5ad75", light: "#ffe1b5",
    artwork: publicPath("/images/auezov-archive.webp"), artworkWidth: 1.85, artworkHeight: 2.85
  },
  shygarmashylyk: {
    walls: "#482942", floor: "#392220", trim: "#d2a173", light: "#ffd1a7",
    artwork: publicPath("/images/museum-gallery.webp"), artworkWidth: 5.5, artworkHeight: 2.8,
    artworkIsIllustration: true
  },
  "abai-zholy-hall": {
    walls: "#294439", floor: "#2d372d", trim: "#caaa74", light: "#f6ddb8",
    artwork: publicPath("/images/qaitqanda.webp"), artworkWidth: 5.7, artworkHeight: 2.95,
    artworkIsIllustration: true
  },
  kolzhazbalar: {
    walls: "#38354d", floor: "#282b3c", trim: "#c8b4a3", light: "#fff1d8",
    artwork: publicPath("/images/abai-manuscript.webp"), artworkWidth: 2, artworkHeight: 2.9
  },
  "adebi-mura": {
    walls: "#213f50", floor: "#252c36", trim: "#dac78b", light: "#ccedff",
    artwork: publicPath("/images/auezov-steppe.webp"), artworkWidth: 5.8, artworkHeight: 2.55,
    artworkIsIllustration: true
  }
};

export function museumRoomDesign(slug: string) {
  return Object.hasOwn(roomDesigns, slug) ? roomDesigns[slug] : undefined;
}
