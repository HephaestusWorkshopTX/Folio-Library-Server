app/audiobook/[id].tsx:36:export function SeekBar({ current, duration, onSeek, tracks }: {
app/series/[id].tsx:46:export function flatChapters(volumes: LibraryVolume[]) {
app/series/[id].tsx:63:export function chapterLabel(chapter: LibraryChapter): string {
components/AudiobookCard.tsx:20:export function AudiobookCard({ item, onPress, onPlay, isPlaying, cardWidth, onContextMenu }: AudiobookCardProps) {
components/bulkEditMerge.ts:21:export function dedupeByName<T extends { name?: string; title?: string }>(arr: T[]): T[] {
components/bulkEditMerge.ts:31:export function calculateIntersection(sets: Set<number>[]): Set<number> {
components/bulkEditMerge.ts:52:export function mergeNamedField(
components/bulkEditMerge.ts:85:export function mergeWritersField(
components/ContinueListeningCard.tsx:16:export function ContinueListeningCard({ item, onPress, onPlay, isPlaying }: ContinueListeningCardProps) {
components/ContinueSection.tsx:240:export function ContinueSection({
components/FilterComponents.tsx:118:export function FilterRow<T extends { id: string | number }>({
components/FilterComponents.tsx:22:export function GradientChip({ label, active, onPress, onContextMenu, showDeleteBadge, onDeletePress }: GradientChipProps) {
components/FilterComponents.tsx:256:export function FilterTab({ label, active, onPress, isFirst, isLast, showTopBorder: _showTopBorder = true }: FilterTabProps) {
components/FilterComponents.tsx:316:export function FilterRowNoLabel<T extends { id: string | number }>({
components/FilterComponents.tsx:400:export function CompactFilterRow({ label, items, selectedId, onSelect }: CompactFilterRowProps) {
components/FilterComponents.tsx:506:export function FilterSection<T extends { id: string | number; title: string }>({
components/FilterDropdowns.tsx:228:export function FilterPill({ label, icon, active = false, onPress, ghost = false }: {
components/FilterDropdowns.tsx:50:export function FilterDropdown<T extends NamedItem>({
components/FolioLogo.tsx:97:export function FolioLogo({
components/LibrarySelector.tsx:19:export function LibrarySelector({
components/MarkdownText.tsx:16:export function MarkdownText({ content, style, numberOfLines }: MarkdownTextProps) {
components/MiniPlayer.tsx:24:export function MiniPlayer() {
components/modals/CoverPickerModal.tsx:39:export function CoverPickerModal({ 
components/modals/EditMetadataModal.tsx:46:export function EditMetadataModal({ 
components/modals/MetadataSearchModal.tsx:35:export function MetadataSearchModal({ 
components/modals/modalStyles.ts:4:export function makeStyles(c: ColorScheme) {
components/ProfileSelector.tsx:93:export function ProfileSelector({ onSelectProfile, onAddProfile: _onAddProfile }: ProfileSelectorProps) {
components/PWAInstallBanner.tsx:7:export function PWAInstallBanner() {
components/SearchBar.tsx:17:export const FILTER_BAR_INSET = Spacing.sm + (Platform.OS === 'web' ? 1 : 0);
components/SeriesCard.tsx:139:export const SeriesCardLarge = React.memo(function SeriesCardLarge({ series, onPress, onContextMenu, coverVersion }: Props) {
components/SeriesCard.tsx:36:export const SeriesCard = React.memo(function SeriesCard({ series, onPress, onContextMenu, style, cardWidth, coverVersion }: Props) {
components/StarfieldBackground.tsx:164:export function StarfieldBackground() {
components/StatsDashboard.tsx:25:export function StatsDashboard() {
constants/theme.ts:37:export function getRainbowGradient(colors: ColorScheme, angle: number = 135): string {
constants/theme.ts:45:export function getButtonGradient(colors: ColorScheme, angle: number = 135): string {
constants/theme.ts:467:export function resolveTheme(
constants/theme.ts:536:export function getGenreChipColors(name: string): {
constants/theme.ts:53:export function getButtonGradientStops(colors: ColorScheme): Array<{ offset: string; color: string }> {
contexts/AudioPlayerContext.tsx:38:export const useAudioPlayer = () => {
contexts/AudioPlayerContext.tsx:46:export function AudioPlayerProvider({ children }: { children: ReactNode }) {
contexts/AuthContext.tsx:325:export const useAuth = () => useContext(AuthContext);
contexts/AuthContext.tsx:50:export function AuthProvider({ children }: { children: ReactNode }) {
contexts/ProfileContext.tsx:558:export function useProfile() {
contexts/ProfileContext.tsx:75:export function ProfileProvider({ children }: { children: React.ReactNode }) {
contexts/ThemeContext.tsx:168:export function ThemeProvider({ children }: { children: ReactNode }) {
contexts/ThemeContext.tsx:350:export const useTheme = () => useContext(ThemeContext);
hooks/useGridColumns.ts:7:export function useGridColumns() {
hooks/useLibraryItem.ts:34:export function useLibraryItem(id: string | number, type: 'kavita' | 'abs') {
hooks/useLibraryResync.ts:11:export function useLibraryResync(
hooks/usePWAInstall.ts:32:export function usePWAInstall() {
hooks/useSeriesContextMenu.ts:24:export function useSeriesContextMenu() {
hooks/useSeriesSearch.ts:13:export function useSeriesSearch(query: string, enabled: boolean, pageSize = 50): Series[] | null {
services/absMetadataParam.ts:6:export function absMetadataParam(name: string): string {
services/AudibleSearchProvider.ts:67:export const audibleSearchProvider = new AudibleSearchProvider();
services/audiobookshelfAPI.ts:795:export const absAPI = new AudiobookshelfAPI();
services/AudiobookshelfProvider.ts:251:export const audiobookshelfProvider = new AudiobookshelfProvider();
services/backup.ts:113:export function downloadBackupFile(content: string, filename?: string): void {
services/chapterGrouping.ts:161:export function formatBadge(chapter: LibraryChapter): string {
services/chapterGrouping.ts:185:export function totalWordCount(rows: ChapterRow[]): number {
services/chapterGrouping.ts:203:export function flattenTocEntries(entries: BookTocEntry[] | null | undefined): FlatTocEntry[] {
services/chapterGrouping.ts:71:export function groupChaptersForDisplay(
services/coverImage.ts:12:export function stripDataUrlPrefix(dataUrl: string): string {
services/coverImage.ts:18:export function sniffImageMime(base64: string): string | null {
services/coverImage.ts:28:export function needsTranscode(dataUrl: string): boolean {
services/coverImage.ts:7:export function dataUrlMime(dataUrl: string): string | null {
services/coverVersion.ts:38:export function getCoverToken(provider: 'kavita' | 'abs', id: string | number): number {
services/coverVersion.ts:43:export function bumpCoverVersion(item?: { provider: 'kavita' | 'abs'; id: string | number }): void {
services/coverVersion.ts:52:export function subscribeCoverVersion(listener: () => void): () => void {
services/coverVersion.ts:59:export function getCoverVersion(): number {
services/coverVersion.ts:63:export function useCoverVersion(): number {
services/feedback.ts:105:export function dismissToast(id: number): void {
services/feedback.ts:110:export function __resetFeedbackForTests(): void {
services/feedback.ts:45:export function subscribeFeedback(listener: () => void): () => void {
services/feedback.ts:51:export function getFeedbackState(): FeedbackState {
services/feedback.ts:62:export function alert(title: string, message?: string, buttons?: FeedbackButton[]): void {
services/feedback.ts:73:export function confirm(
services/feedback.ts:90:export function toast(message: string, kind: ToastItem['kind'] = 'info'): void {
services/feedback.ts:95:export function dismissAlert(buttonIndex?: number): void {
services/GoogleBooksSearchProvider.ts:85:export const googleBooksSearchProvider = new GoogleBooksSearchProvider();
services/kavitaAPI.ts:1793:export const kavitaAPI = new KavitaAPI();
services/kavitaAPI.ts:201:export function pickBestFile(files: ChapterFile[]): ChapterFile | undefined {
services/kavitaAPI.ts:207:export function chapterEffectiveFormat(chapter: Chapter): number {
services/kavitaMetadataLocks.ts:101:export function withSeriesEditLocks<T extends SeriesNames>(update: T, current: SeriesNames | null): T & MetadataLocks {
services/kavitaMetadataLocks.ts:61:export function withEditLocks(next: SeriesMetadata, previous: SeriesMetadata | null): SeriesMetadata & MetadataLocks {
services/kavitaMetadataLocks.ts:85:export function preUnlockFlags(next: SeriesMetadata, previous: SeriesMetadata | null): MetadataLocks {
services/KavitaProvider.ts:225:export const kavitaProvider = new KavitaProvider();
services/kavitaSentinels.ts:15:export function realNumber(value: unknown): number | null {
services/kavitaSentinels.ts:7:export function isKavitaSentinel(value: unknown): boolean {
services/libraryResync.ts:29:export function formatResyncError(err: unknown): string {
services/navigation.ts:8:export function goBack(router: Router, fallback: Href): void {
services/OpenLibrarySearchProvider.ts:57:export const openLibrarySearchProvider = new OpenLibrarySearchProvider();
services/seriesGrouping.ts:13:export function normalizeSeriesName(name: string | undefined | null): string {
services/seriesGrouping.ts:52:export function groupSeriesVariants<T extends GroupableSeries>(
services/serverDiscovery.ts:264:export function getLikelySubnet(): string[] {
services/stats.ts:564:export function formatDuration(minutes: number): string {
services/stats.ts:577:export function getDayName(day: number): string {
services/stats.ts:583:export function getMonthName(month: number): string {
