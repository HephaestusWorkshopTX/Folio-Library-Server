import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, Image, TouchableOpacity,
  ScrollView, ActivityIndicator,
  TextInput, useWindowDimensions,
  DeviceEventEmitter
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { absAPI, ABSAudioTrack } from '@/services/audiobookshelfAPI';
import { LibraryFactory } from '@/services/LibraryFactory';
import { LibrarySeriesDetail } from '@/services/LibraryProvider';
import { useAudioPlayer } from '@/contexts/AudioPlayerContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Typography, Spacing, Radius, getGenreChipColors, ColorScheme } from '@/constants/theme';
import { EditMetadataModal } from '@/components/modals/EditMetadataModal';
import { CoverPickerModal } from '@/components/modals/CoverPickerModal';
import { MetadataSearchModal } from '@/components/modals/MetadataSearchModal';
import { MarkdownText } from '@/components/MarkdownText';
import { startReadingSession, endReadingSession } from '@/services/stats';
import { goBack } from '@/services/navigation';
import { alert } from '@/services/feedback';
import { credentials } from '@/config/credentials';

import Slider from '@react-native-community/slider';

function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function SeekBar({ current, duration, onSeek, tracks }: {
  current: number; duration: number; onSeek: (seconds: number) => void;
  tracks?: ABSAudioTrack[];
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [isSliding, setIsSliding] = useState(false);
  const [slidingValue, setSlidingValue] = useState(0);
  const [sliderWidth, setSliderWidth] = useState(0);

  const displayTime = isSliding ? slidingValue : current;

  // The slider thumb is ~14px wide; track runs from thumbRadius to (width - thumbRadius)
  const THUMB_INSET = 7;
  const trackSpan = Math.max(0, sliderWidth - THUMB_INSET * 2);

  // File boundary markers — skip index 0 (startOffset = 0, i.e. the beginning)
  const markers = (tracks && duration > 0 && trackSpan > 0)
    ? tracks.filter(t => t.startOffset > 0).map(t => ({
        x: THUMB_INSET + (t.startOffset / duration) * trackSpan,
        title: t.title,
        startOffset: t.startOffset,
      }))
    : [];

  return (
    <View style={styles.seekerBlock}>
      <View
        onLayout={e => setSliderWidth(e.nativeEvent.layout.width)}
        style={{ position: 'relative' }}
      >
        <Slider
          style={{ width: '100%', height: 40 }}
          minimumValue={0}
          maximumValue={duration > 0 ? duration : 1}
          value={current}
          onValueChange={(value) => {
            setIsSliding(true);
            setSlidingValue(value);
          }}
          onSlidingComplete={(value) => {
            setIsSliding(false);
            if (Number.isFinite(value)) {
              onSeek(value);
            }
          }}
          minimumTrackTintColor={colors.textPrimary}
          maximumTrackTintColor={colors.borderLight}
          thumbTintColor={colors.textPrimary}
        />
        {/* File boundary markers */}
        {markers.map((marker) => (
          <View
            key={marker.startOffset}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: marker.x - 1,
              top: 15,
              width: 2,
              height: 10,
              backgroundColor: colors.accent,
              opacity: 0.55,
              borderRadius: 1,
            }}
          />
        ))}
      </View>

      <View style={styles.timeRow}>
        <Text style={styles.timeText}>{formatTime(displayTime)}</Text>
        <Text style={styles.timeText}>
          -{formatTime(Math.max(0, duration - displayTime))}
        </Text>
      </View>
    </View>
  );
}

export default function AudiobookPlayerScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= 500;
  const styles = makeStyles(colors, isWide);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    nowPlaying, isPlaying, sessionTime, togglePlayPause,
    skipBack, skipForward, seekSession, play, playbackRate, setRate,
  } = useAudioPlayer();

  const [item, setItem] = useState<LibrarySeriesDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editVisible, setEditVisible] = useState(false);
  const [coverPickerVisible, setCoverPickerVisible] = useState(false);
  const [coverKey, setCoverKey] = useState(0);
  const [chaptersVisible, setChaptersVisible] = useState(false);
  const [kavitaMatch, setKavitaMatch] = useState<{ id: number; name: string } | null | undefined>(undefined);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [editingAuthor, setEditingAuthor] = useState(false);
  const [authorDraft, setAuthorDraft] = useState('');
  const [inlineSaving, setInlineSaving] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [metaSearchVisible, setMetaSearchVisible] = useState(false);
  // Optimistic overrides — applied locally after save so 404 on re-fetch doesn't block the UI
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const [authorOverride, setAuthorOverride] = useState<string | null>(null);
  
  const provider = LibraryFactory.getProvider('abs');

  const isCurrentItem = nowPlaying?.item.id === id;
  const duration = isCurrentItem ? nowPlaying!.session.duration : (item?.totalDuration ?? 0);
  const displayTime = sessionTime;

  // Load item on initial mount only - don't auto-reload when nowPlaying changes
  useEffect(() => {
    setTitleOverride(null);
    setAuthorOverride(null);
    if (isCurrentItem) {
      setItem(nowPlaying!.item);
      setLoading(false);
    } else {
      loadItem();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]); // Only re-run when id changes, not when isCurrentItem changes

  // Search Kavita for a matching ebook series once the title is known
  useEffect(() => {
    const title = item?.name;
    const kavita = LibraryFactory.getProvider('kavita');
    if (!title) { setKavitaMatch(null); return; }
    
    setKavitaMatch(undefined); // searching
    kavita.search(title).then((results) => {
      const match = results.find((s) => {
        const t = s.title.toLowerCase();
        const q = title.toLowerCase();
        return t.includes(q.split(':')[0].toLowerCase()) || q.includes(t.split(':')[0].toLowerCase());
      });
      setKavitaMatch(match ? { id: Number(match.id), name: match.title } : null);
    }).catch(() => setKavitaMatch(null));
  }, [item?.name]);

  // Refresh when playback is stopped (to sync final progress/metadata)
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('FOLIO_PLAYBACK_STOPPED', (data) => {
      if (data.itemId === id) {
        console.log('[AudiobookPlayer] Stop detected, auto-refreshing item:', id);
        refreshItem();
      }
    });
    return () => sub.remove();
  }, [id]);

  // Track audiobook listening session for stats
  useEffect(() => {
    let sessionId: string | null = null;
    let startTime: number = 0;
    const bookTitle = item?.name || 'Unknown Audiobook';

    const initSession = async () => {
      if (!isCurrentItem || !isPlaying) return;
      sessionId = await startReadingSession(String(id), bookTitle, 'audiobook');
      startTime = Date.now();
    };

    initSession();

    return () => {
      if (sessionId && startTime > 0) {
        const progressPercent = duration > 0 ? (displayTime / duration) * 100 : 0;
        endReadingSession(
          sessionId,
          String(id),
          bookTitle,
          startTime,
          'audiobook',
          undefined,
          progressPercent
        );
      }
    };
  }, [id, isCurrentItem, isPlaying, item?.name]);

  async function loadItem() {
    console.log('[AudiobookPlayer] loading id:', id);
    setLoadError(null);
    try {
      const data = await provider.getSeriesDetail(id);
      setItem(data);
      // Check auto-play setting before playing
      const autoPlay = await credentials.abs.isAutoPlayEnabled();
      if (autoPlay) {
        // Play the first item in the series (for ABS detail, this is the item itself mapped as a series)
        const absItem = await absAPI.getLibraryItem(String(id));
        await play(absItem);
      }
    } catch (e: any) {
      console.error('[AudiobookPlayer] failed:', e);
      setLoadError(e?.message || 'Failed to load audiobook');
    } finally {
      setLoading(false);
    }
  }

  /** Refresh item metadata without restarting playback. */
  async function refreshItem() {
    try {
      const data = await provider.getSeriesDetail(id);
      setItem(data);
      // Clear overrides — server data is now fresh
      setTitleOverride(null);
      setAuthorOverride(null);
    } catch {
      // Silent — overrides remain as fallback display
    }
  }

  async function saveTitle() {
    const trimmed = titleDraft.trim();
    if (!trimmed || !item) { setEditingTitle(false); return; }
    setInlineSaving(true);
    // Apply override immediately so UI responds before the re-fetch
    setTitleOverride(trimmed);
    try {
      await provider.updateSeriesMetadata({ ...item, name: trimmed });
      await refreshItem(); // Try to confirm from server; clears override on success
    } catch (e: any) {
      setTitleOverride(null); // Revert override if save actually failed
      alert('Save failed', e?.message ?? 'Unknown error');
    } finally {
      setInlineSaving(false);
      setEditingTitle(false);
    }
  }

  async function saveAuthor() {
    const trimmed = authorDraft.trim();
    if (!item) { setEditingAuthor(false); return; }
    setInlineSaving(true);
    setAuthorOverride(trimmed);
    try {
      await provider.updateSeriesMetadata({ ...item, authorName: trimmed });
      await refreshItem();
    } catch (e: any) {
      setAuthorOverride(null);
      alert('Save failed', e?.message ?? 'Unknown error');
    } finally {
      setInlineSaving(false);
      setEditingAuthor(false);
    }
  }

  const handleNavigateToEbook = useCallback(() => {
    if (!kavitaMatch) return;
    // Replace this screen with the ebook detail — back() then push raced and
    // could leave the audiobook underneath, so Back landed on "another book".
    router.replace({ pathname: '/series/[id]', params: { id: String((kavitaMatch as any).id) } });
  }, [kavitaMatch, router]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.textMuted} />
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '600', marginTop: 12 }}>Couldn't load audiobook</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 6, textAlign: 'center', paddingHorizontal: 32 }}>{loadError}</Text>
        <TouchableOpacity
          onPress={() => { setLoading(true); loadItem(); }}
          style={{ marginTop: 20, backgroundColor: colors.accent, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 }}
        >
          <Text style={{ color: colors.textOnAccent, fontWeight: '600' }}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => goBack(router, '/(tabs)/audiobooks')} style={{ marginTop: 12 }}>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const displayItem = isCurrentItem ? nowPlaying!.item : item;
  if (!displayItem) return null;

  // If it's a LibrarySeriesDetail, fields are flattened.
  // If it's an ABS item (from nowPlaying), we might need to be careful, 
  // but LibraryProvider.getSeriesDetail returns a LibrarySeriesDetail.
  const displayTitle = titleOverride ?? (displayItem as any).name ?? (displayItem as any).media?.metadata?.title;
  const displayAuthor = authorOverride ?? (displayItem as any).authorName ?? (displayItem as any).media?.metadata?.authorName;
  const displaySummary = (displayItem as any).summary ?? (displayItem as any).media?.metadata?.description;
  const displayGenres = (displayItem as any).genres || [];
  const displayTags = (displayItem as any).tags || [];
  const displayNarrator = (displayItem as any).narrator ?? (displayItem as any).media?.metadata?.narrator;
  
  const coverUri = absAPI.getCoverUrl(String(displayItem.id), coverKey > 0);

  return (
    <>
      <View style={styles.screen}>
        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => goBack(router, '/(tabs)/audiobooks')}>
            <Ionicons name="chevron-down" size={26} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* ── Full-width seeker (always at screen level) ── */}
        <SeekBar
          current={displayTime}
          duration={duration}
          onSeek={async (v) => { await seekSession(v); }}
          tracks={isCurrentItem ? nowPlaying!.tracks : undefined}
        />

        {/* ── Body (scrollable on narrow) ── */}
        <ScrollView
          scrollEnabled={!isWide}
          style={{ flex: 1 }}
          contentContainerStyle={isWide
            ? { flex: 1 }
            : { gap: Spacing.lg, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Two-column on wide, stacked on narrow */}
          <View style={styles.body}>

            {/* ── Left col: cover + playback controls ── */}
            <View style={styles.leftCol}>
              <TouchableOpacity onPress={() => setCoverPickerVisible(true)} activeOpacity={0.85}>
                <Image source={{ uri: coverUri }} style={styles.cover} resizeMode="cover" />
                <View style={styles.coverEditOverlay}>
                  <Ionicons name="camera-outline" size={14} color="#fff" />
                </View>
              </TouchableOpacity>

              {/* Play controls */}
              <View style={styles.controls}>
                <TouchableOpacity onPress={() => skipBack(15)} style={styles.controlBtn}>
                  <Ionicons name="play-back" size={24} color={colors.textPrimary} />
                  <Text style={styles.skipLabel}>15</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={togglePlayPause} style={styles.playBtn}>
                  <Ionicons
                    name={isPlaying && isCurrentItem ? 'pause' : 'play'}
                    size={30}
                    color={colors.textOnAccent}
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => skipForward(30)} style={styles.controlBtn}>
                  <Ionicons name="play-forward" size={24} color={colors.textPrimary} />
                  <Text style={styles.skipLabel}>30</Text>
                </TouchableOpacity>
              </View>

              {/* Speed + chapter toggle */}
              <View style={styles.bottomRow}>
                <View style={styles.speedRow}>
                  <Ionicons name="speedometer-outline" size={12} color={colors.textMuted} />
                  {[1.0, 1.25, 1.5, 2.0].map(speed => (
                    <TouchableOpacity key={speed} onPress={() => setRate?.(speed)} style={{ padding: 2 }}>
                      <Text style={{
                        color: playbackRate === speed ? colors.textOnAccent : colors.textSecondary,
                        backgroundColor: playbackRate === speed ? colors.accent : 'transparent',
                        paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, overflow: 'hidden',
                        fontWeight: playbackRate === speed ? 'bold' : 'normal',
                        fontSize: 11,
                      }}>{speed}x</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {isCurrentItem && nowPlaying!.tracks.length > 0 && (
                  <TouchableOpacity
                    style={[styles.chip, chaptersVisible && { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}
                    onPress={() => setChaptersVisible(v => !v)}
                  >
                    <Ionicons name="list" size={12} color={chaptersVisible ? colors.accent : colors.textSecondary} />
                    <Text style={[styles.chipText, chaptersVisible && { color: colors.accent }]}>
                      {nowPlaying!.trackIndex + 1}/{nowPlaying!.tracks.length}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Chapter tray (narrow: right below controls) */}
              {!isWide && chaptersVisible && isCurrentItem && (
                <View style={[styles.chapterTray, { maxHeight: 250, marginBottom: Spacing.md }]}>
                  <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled>
                    {nowPlaying!.tracks.map((track: any, i: number) => {
                      const isActive = i === nowPlaying!.trackIndex;
                      return (
                        <TouchableOpacity
                          key={track.index}
                          style={[styles.chapterRow, isActive && styles.chapterRowActive]}
                          onPress={() => { seekSession(track.startOffset); setChaptersVisible(false); }}
                        >
                          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginRight: Spacing.md }}>
                            {isActive
                              ? <Ionicons name="volume-high" size={12} color={colors.accent} />
                              : <Text style={{ fontSize: Typography.xs, color: colors.textMuted, minWidth: 20, textAlign: 'right' }}>{i + 1}</Text>
                            }
                            <Text style={[styles.chapterTitle, isActive && styles.chapterTitleActive]} numberOfLines={1}>
                              {track.title || `File ${i + 1}`}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end', gap: 1 }}>
                            <Text style={styles.chapterDuration}>{formatTime(track.duration)}</Text>
                            <Text style={{ fontSize: 10, color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
                              @{formatTime(track.startOffset)}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Chapter tray (inside left col on wide) */}
              {isWide && chaptersVisible && isCurrentItem && (
                <View style={styles.chapterTray}>
                  <ScrollView showsVerticalScrollIndicator={false}>
                    {nowPlaying!.tracks.map((track: any, i: number) => {
                      const isActive = i === nowPlaying!.trackIndex;
                      return (
                        <TouchableOpacity
                          key={track.index}
                          style={[styles.chapterRow, isActive && styles.chapterRowActive]}
                          onPress={() => { seekSession(track.startOffset); setChaptersVisible(false); }}
                        >
                          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginRight: Spacing.md }}>
                            {isActive
                              ? <Ionicons name="volume-high" size={12} color={colors.accent} />
                              : <Text style={{ fontSize: Typography.xs, color: colors.textMuted, minWidth: 20, textAlign: 'right' }}>{i + 1}</Text>
                            }
                            <Text style={[styles.chapterTitle, isActive && styles.chapterTitleActive]} numberOfLines={1}>
                              {track.title || `File ${i + 1}`}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end', gap: 1 }}>
                            <Text style={styles.chapterDuration}>{formatTime(track.duration)}</Text>
                            <Text style={{ fontSize: 10, color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
                              @{formatTime(track.startOffset)}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* ── Right col / below-cover (info + inline editing) ── */}
            <View style={styles.rightCol}>
              {/* Inline-editable title */}
              {editingTitle ? (
                <View style={styles.inlineEditRow}>
                  <TextInput
                    style={styles.inlineEditInput}
                    value={titleDraft}
                    onChangeText={setTitleDraft}
                    autoFocus
                    selectTextOnFocus
                    returnKeyType="done"
                    onSubmitEditing={saveTitle}
                  />
                  <TouchableOpacity onPress={saveTitle} disabled={inlineSaving} style={styles.inlineEditBtn}>
                    {inlineSaving
                      ? <ActivityIndicator size="small" color={colors.accent} />
                      : <Ionicons name="checkmark" size={20} color={colors.accent} />}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setEditingTitle(false)} style={styles.inlineEditBtn}>
                    <Ionicons name="close" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => { setTitleDraft(displayTitle || ''); setEditingTitle(true); }}
                  activeOpacity={0.85}
                  style={styles.inlineTouchable}
                >
                  <Text style={styles.title} numberOfLines={3}>{displayTitle}</Text>
                  <Ionicons name="pencil" size={13} color={colors.textMuted} style={{ marginTop: 4 }} />
                </TouchableOpacity>
              )}

              {/* Inline-editable author */}
              {editingAuthor ? (
                <View style={styles.inlineEditRow}>
                  <TextInput
                    style={[styles.inlineEditInput, { fontSize: Typography.md }]}
                    value={authorDraft}
                    onChangeText={setAuthorDraft}
                    autoFocus
                    selectTextOnFocus
                    returnKeyType="done"
                    onSubmitEditing={saveAuthor}
                    placeholder="Author name…"
                    placeholderTextColor={colors.textMuted}
                  />
                  <TouchableOpacity onPress={saveAuthor} disabled={inlineSaving} style={styles.inlineEditBtn}>
                    {inlineSaving
                      ? <ActivityIndicator size="small" color={colors.accent} />
                      : <Ionicons name="checkmark" size={20} color={colors.accent} />}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setEditingAuthor(false)} style={styles.inlineEditBtn}>
                    <Ionicons name="close" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => { setAuthorDraft(displayAuthor || ''); setEditingAuthor(true); }}
                  activeOpacity={0.85}
                  style={styles.inlineTouchable}
                >
                  <Text style={styles.author}>{displayAuthor || 'Add author…'}</Text>
                  <Ionicons name="pencil" size={12} color={colors.textMuted} style={{ marginTop: 2 }} />
                </TouchableOpacity>
              )}

              {displayNarrator ? (
                <Text style={styles.narrator} numberOfLines={1}>Narrated by {displayNarrator}</Text>
              ) : null}

              {/* Genres + tags chips */}
              {(displayGenres.length > 0 || displayTags.length > 0) && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
                  {displayGenres.map((g: any) => {
                    const chipColors = getGenreChipColors(g.title || g);
                    return (
                      <View key={g.id || g.title} style={[styles.metaChip, {
                        backgroundColor: chipColors.gradientStart,
                        borderColor: chipColors.borderColor,
                      }]}>
                        <Text style={[styles.metaChipText, { color: chipColors.textColor }]}>{g.title || g}</Text>
                      </View>
                    );
                  })}
                  {displayTags.map((t: any) => {
                    const chipColors = getGenreChipColors(t.title || t);
                    return (
                      <View key={t.id || t.title} style={[styles.metaChip, {
                        backgroundColor: chipColors.gradientEnd,
                        borderColor: chipColors.borderColor,
                      }]}>
                        <Text style={[styles.metaChipText, { color: chipColors.textColor }]}>{t.title || t}</Text>
                      </View>
                    );
                  })}
                </ScrollView>
              )}

              {/* Description */}
              {displaySummary ? (
                <TouchableOpacity onPress={() => setDescExpanded(v => !v)} activeOpacity={0.8}>
                  <MarkdownText
                    content={displaySummary}
                    numberOfLines={descExpanded ? undefined : 4}
                    style={styles.desc}
                  />
                  <Text style={styles.descToggle}>{descExpanded ? 'Show less' : 'Read more'}</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={() => setEditVisible(true)} activeOpacity={0.8}>
                  <Text style={styles.noDesc}>No description — tap ✏ to add one.</Text>
                </TouchableOpacity>
              )}

              {kavitaMatch && (
                <TouchableOpacity
                  style={[styles.ebookBanner, { marginBottom: Spacing.md, alignSelf: 'flex-start', paddingHorizontal: Spacing.md }]}
                  activeOpacity={0.85}
                  onPress={handleNavigateToEbook}
                >
                  <Ionicons name="book" size={14} color={colors.accent} />
                  <Text style={styles.ebookBannerTitle} numberOfLines={1}>Ebook: {kavitaMatch.name}</Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.accent} />
                </TouchableOpacity>
              )}

              {/* Action buttons row */}
              <View style={{ flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' }}>
                <TouchableOpacity style={styles.editMetaBtn} onPress={() => setEditVisible(true)} activeOpacity={0.85}>
                  <Ionicons name="create-outline" size={16} color={colors.accent} />
                  <Text style={styles.editMetaBtnText}>Edit tags</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.editMetaBtn} onPress={() => setMetaSearchVisible(true)} activeOpacity={0.85}>
                  <Ionicons name="globe-outline" size={16} color={colors.accent} />
                  <Text style={styles.editMetaBtnText}>Search metadata</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.editMetaBtn} onPress={() => setCoverPickerVisible(true)} activeOpacity={0.85}>
                  <Ionicons name="image-outline" size={16} color={colors.accent} />
                  <Text style={styles.editMetaBtnText}>Cover</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>

      <EditMetadataModal
        visible={editVisible}
        seriesId={String(displayItem.id)}
        seriesName={displayTitle || ''}
        providerType="abs"
        onClose={() => setEditVisible(false)}
        onSaved={refreshItem}
      />

      <CoverPickerModal
        visible={coverPickerVisible}
        seriesId={String(displayItem.id)}
        seriesName={displayTitle || ''}
        authorName={displayAuthor || ''}
        providerType="abs"
        onClose={() => setCoverPickerVisible(false)}
        onSaved={() => { setCoverKey(k => k + 1); refreshItem(); }}
      />

      <MetadataSearchModal
        visible={metaSearchVisible}
        seriesId={String(displayItem.id)}
        seriesName={displayTitle || ''}
        providerType="abs"
        onClose={() => setMetaSearchVisible(false)}
        onApplied={() => {
          refreshItem();
        }}
      />
    </>
  );
}

const makeStyles = (colors: ColorScheme, isWide = false) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingTop: 52,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerChips: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  // Two-column on wide, stacked on narrow
  body: {
    flex: isWide ? 1 : 0,
    flexDirection: isWide ? 'row' : 'column',
    gap: Spacing.xl,
    alignItems: isWide ? 'flex-start' : 'stretch',
  },
  leftCol: {
    width: isWide ? 220 : undefined,
    flexShrink: 0,
    gap: Spacing.md,
    alignItems: 'stretch',
  },
  rightCol: {
    flex: isWide ? 1 : 0,
    gap: Spacing.md,
  },
  cover: {
    width: isWide ? 220 : '100%',
    aspectRatio: 1,
    borderRadius: Radius.lg,
    backgroundColor: colors.surface + '88',
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
    alignSelf: isWide ? 'stretch' : 'center',
    maxWidth: isWide ? undefined : 280,
  },
  coverEditOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: Radius.full,
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: colors.textPrimary,
    fontFamily: 'Georgia',
    lineHeight: 28,
  },
  author: {
    fontSize: Typography.sm,
    color: colors.textSecondary,
  },
  narrator: {
    fontSize: Typography.xs,
    color: colors.textMuted,
  },
  inlineTouchable: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  inlineEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  inlineEditInput: {
    flex: 1,
    fontSize: Typography.xl,
    fontWeight: Typography.bold as any,
    color: colors.textPrimary,
    fontFamily: 'Georgia',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  inlineEditBtn: {
    padding: 4,
  },
  metaChip: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    marginRight: Spacing.xs,
    borderWidth: 1,
  },
  metaChipText: {
    fontSize: Typography.xs,
  },
  desc: {
    fontSize: Typography.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  descToggle: {
    fontSize: Typography.xs,
    color: colors.accent,
    marginTop: 4,
  },
  noDesc: {
    fontSize: Typography.sm,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  editMetaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.accent + '66',
    backgroundColor: colors.accentSoft,
  },
  editMetaBtnText: {
    fontSize: Typography.xs,
    color: colors.accent,
    fontWeight: Typography.medium as any,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  speedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  chapterTray: {
    maxHeight: 200,
    backgroundColor: colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: Typography.medium as any,
  },
  centered: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtn: {
    padding: 4,
  },
  seekerBlock: {
    width: '100%',
    gap: Spacing.md,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: Typography.xs,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xl,
  },
  controlBtn: {
    alignItems: 'center',
    gap: 2,
  },
  skipLabel: {
    fontSize: 10,
    color: colors.textMuted,
  },
  playBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  chapterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  chapterRowActive: {},
  chapterTitle: {
    flex: 1,
    fontSize: Typography.base,
    color: colors.textSecondary,
    marginRight: Spacing.md,
  },
  chapterTitleActive: {
    color: colors.accent,
    fontWeight: Typography.semibold,
  },
  chapterDuration: {
    fontSize: Typography.xs,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  ebookBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: Spacing.sm,
    backgroundColor: colors.accentSoft,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.accent + '66',
    gap: 6,
  },
  ebookBannerTitle: {
    flex: 1,
    fontSize: 11,
    fontWeight: Typography.medium as any,
    color: colors.accent,
  },
});
