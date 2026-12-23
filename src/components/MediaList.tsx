import { Linking, View } from 'react-native';
import { Image } from 'expo-image';
import { Play } from 'lucide-react-native';
import { Pressy } from './Pressy';
import { Txt } from './Txt';
import { youtubeThumb, youtubeUrl } from '@/lib/api';
import { newsDate } from '@/lib/format';
import { parseStream } from '@/lib/stream';
import { usePlayer } from '@/store/PlayerProvider';
import { palette, space } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import type { MediaItem } from '@/types';
import { NevePosata, useSpazioNeve } from './natale/NevePosata';

/** Copertina e link di un video (YouTube: riferimento = id) o podcast (riferimento = URL) */
export function mediaLinks(m: MediaItem) {
  const isUrl = /^https?:\/\//.test(m.ref);
  const video = m.type === 'video';
  return {
    video,
    cover: m.cover ?? (video && !isUrl ? youtubeThumb(m.ref) : null),
    url: isUrl ? m.ref : youtubeUrl(m.ref),
  };
}

/** Apertura di un video o podcast: su YouTube nel player interno (come le dirette), gli altri link nell'app esterna */
export function useOpenMedia() {
  const player = usePlayer();
  return (m: MediaItem) => {
    const { url } = mediaLinks(m);
    if (parseStream(m.ref)?.kind === 'youtube') player.open(m.ref, m.title, 'media');
    else Linking.openURL(url);
  };
}

/** Video e podcast della tabella "media": quelli su YouTube si aprono nel player interno */
export function MediaList({ items }: { items: MediaItem[] }) {
  const { c } = useTheme();
  const spazioNeve = useSpazioNeve();
  const openMedia = useOpenMedia();
  return (
    <View style={{ gap: space.sm }}>
      {items.map((m) => {
        const { video, cover } = mediaLinks(m);
        return (
          <Pressy key={m.id} onPress={() => openMedia(m)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={m.title}
            style={{ flexDirection: 'row', gap: space.md, padding: space.sm, paddingTop: space.sm + spazioNeve, borderRadius: 18, backgroundColor: c.card, borderWidth: 1, borderColor: c.line }}>
            <NevePosata />
            <View style={{ width: 112, minHeight: 63, alignSelf: 'stretch', borderRadius: 12, overflow: 'hidden', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
              {cover ? <Image source={cover} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" /> : null}
              {video ? (
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(6,26,58,0.6)', alignItems: 'center', justifyContent: 'center' }}>
                  <Play size={15} color="#fff" fill="#fff" />
                </View>
              ) : null}
            </View>
            <View style={{ flex: 1, justifyContent: 'center', gap: space.xs }}>
              <Txt w={700} size={11} color={palette.gold}>{video ? 'VIDEO' : 'PODCAST'}{m.label ? `  ·  ${m.label}` : ''}</Txt>
              <Txt w={700} size={14.5} numberOfLines={2}>{m.title}</Txt>
              {m.date ? <Txt size={12} color="muted">{newsDate(m.date)}</Txt> : null}
            </View>
          </Pressy>
        );
      })}
    </View>
  );
}
