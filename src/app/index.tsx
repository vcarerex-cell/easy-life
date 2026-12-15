import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dbPromise, initializeDatabase } from '../database/db';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

type Video = {
  id: number;
  title: string;
  url: string;
  platform: string | null;
  category: string | null;
};

const categories = [
  { name: 'All', icon: '✨' },
  { name: 'Education', icon: '📚' },
  { name: 'Finance', icon: '💰' },
  { name: 'Health', icon: '❤️' },
  { name: 'Technology', icon: '💻' },
  { name: 'Business', icon: '💼' },
  { name: 'Travel', icon: '✈️' },
  { name: 'Motivation', icon: '🔥' },
];

function ActionButton({ title, onPress, secondary = false }: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryText]}>
        {title}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const [url, setUrl] = useState('');
  const [videos, setVideos] = useState<Video[]>([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadVideos() {
    try {
      await initializeDatabase();
      const db = await dbPromise;
      const rows = await db.getAllAsync<Video>(
        'SELECT id, title, url, platform, category FROM videos ORDER BY id DESC'
      );
      setVideos(rows);
    } catch (error) {
      console.error('Load error:', error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadVideos();
  }, []);

  function detectPlatform(link: string) {
    const value = link.toLowerCase();
    if (value.includes('youtube.com') || value.includes('youtu.be')) return 'YouTube';
    if (value.includes('instagram.com')) return 'Instagram';
    if (value.includes('facebook.com') || value.includes('fb.watch')) return 'Facebook';
    return 'Website';
  }

  async function saveLink() {
    const cleanUrl = url.trim();

    if (!/^https?:\/\/\S+/i.test(cleanUrl)) {
      Alert.alert('Invalid link', 'Please paste a valid video URL.');
      return;
    }

    try {
      await initializeDatabase();
      const db = await dbPromise;
      const platform = detectPlatform(cleanUrl);
      const title = platform + ' video';

      await db.runAsync(
        'INSERT INTO videos (title, url, platform, category) VALUES (?, ?, ?, ?)',
        [title, cleanUrl, platform, category === 'All' ? 'Other' : category]
      );

      setUrl('');
      await loadVideos();
      Alert.alert('Saved!', 'Your link has been added to your library.');
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Could not save this link.');
    }
  }

  async function openLink(link: string) {
    try {
      await Linking.openURL(link);
    } catch {
      Alert.alert('Error', 'Could not open this link.');
    }
  }

  async function deleteLink(id: number) {
    const remove = async () => {
      try {
        const db = await dbPromise;
        await db.runAsync('DELETE FROM videos WHERE id = ?', [id]);
        await loadVideos();
      } catch {
        Alert.alert('Error', 'Could not delete this link.');
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Delete this saved link?')) await remove();
    } else {
      Alert.alert('Delete link?', 'Do you want to remove this link?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: remove },
      ]);
    }
  }

  async function exportPDF() {
    try {
      const db = await dbPromise;
      const rows = await db.getAllAsync<Video>(
        'SELECT title, url, platform, category FROM videos ORDER BY id DESC'
      );

      if (!rows.length) {
        Alert.alert('Library empty', 'Save some links before exporting.');
        return;
      }

      const html = `
        <html><body style="font-family:Arial;padding:24px">
        <h1>EASY LIFE</h1><p>Your personal video library</p>
        ${rows.map((item, index) => `
          <div style="padding:12px;border-bottom:1px solid #ddd">
            <b>${index + 1}. ${item.title}</b><br/>
            ${item.platform || ''} • ${item.category || 'Other'}<br/>
            <a href="${item.url}">${item.url}</a>
          </div>
        `).join('')}
        </body></html>`;

      const file = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri);
      } else {
        Alert.alert('PDF created', file.uri);
      }
    } catch (error) {
      console.error('PDF error:', error);
      Alert.alert('Error', 'Could not export PDF.');
    }
  }

  const filteredVideos = videos.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category;
    const term = search.toLowerCase();
    const matchesSearch =
      item.title.toLowerCase().includes(term) ||
      item.url.toLowerCase().includes(term);
    return matchesCategory && matchesSearch;
  });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>EASY<Text style={styles.logoBlue}> LIFE</Text></Text>
            <Text style={styles.tagline}>Your knowledge, organized.</Text>
          </View>
          <View style={styles.logoIcon}>
            <Text style={styles.logoIconText}>EL</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>YOUR PERSONAL VIDEO LIBRARY</Text>
          <Text style={styles.heroTitle}>Save it. Organize it.{"\n"}Find it anytime.</Text>
          <Text style={styles.heroDescription}>
            Keep your favourite videos and useful links in one place.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🔗  Save a video link</Text>
          <Text style={styles.helper}>Paste a YouTube, Instagram or Facebook link below.</Text>
          <TextInput
            value={url}
            onChangeText={setUrl}
            placeholder="Paste your video URL here..."
            placeholderTextColor="#929BAA"
            autoCapitalize="none"
            keyboardType="url"
            style={styles.input}
          />
          <ActionButton title="＋  Save Link" onPress={saveLink} />
          <Text style={styles.localNote}>🔒 Your links are stored on this device.</Text>
        </View>

        <ActionButton title="📄  Export PDF Backup" onPress={exportPDF} secondary />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Explore Categories</Text>
          <Text style={styles.helper}>Choose a category to organize your links.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {categories.map((item) => (
              <Pressable
                key={item.name}
                onPress={() => setCategory(item.name)}
                style={({ pressed }) => [
                  styles.category,
                  category === item.name && styles.categoryActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.categoryIcon}>{item.icon}</Text>
                <Text style={[
                  styles.categoryText,
                  category === item.name && styles.categoryTextActive,
                ]}>{item.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.libraryHeader}>
            <View>
              <Text style={styles.sectionTitle}>My Library</Text>
              <Text style={styles.helper}>{filteredVideos.length} saved links</Text>
            </View>
          </View>

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="🔍  Search your saved links..."
            placeholderTextColor="#929BAA"
            style={styles.searchInput}
          />

          {loading ? (
            <Text style={styles.emptyText}>Loading your library...</Text>
          ) : filteredVideos.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>📂</Text>
              <Text style={styles.emptyTitle}>Your library is empty</Text>
              <Text style={styles.helper}>Save your first video link and it will appear here.</Text>
            </View>
          ) : (
            filteredVideos.map((item) => (
              <View key={item.id} style={styles.videoCard}>
                <Pressable
                  onPress={() => openLink(item.url)}
                  style={({ pressed }) => [styles.videoMain, pressed && styles.pressed]}
                >
                  <Text style={styles.videoTitle}>{item.title}</Text>
                  <Text style={styles.videoMeta}>
                    {item.platform || 'Website'} • {item.category || 'Other'}
                  </Text>
                  <Text style={styles.videoUrl} numberOfLines={1}>{item.url}</Text>
                  <Text style={styles.openText}>Tap to open ↗</Text>
                </Pressable>
                <Pressable
                  onPress={() => deleteLink(item.id)}
                  style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
                >
                  <Text style={styles.deleteText}>Delete</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>

        <Text style={styles.footer}>EASY LIFE  •  YOUR DIGITAL LIBRARY</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F7FC' },
  container: { padding: 20, paddingBottom: 45, maxWidth: 760, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  logo: { fontSize: 27, fontWeight: '900', color: '#17243A', letterSpacing: -1 },
  logoBlue: { color: '#208AEF' },
  tagline: { color: '#758198', fontSize: 13, marginTop: 3 },
  logoIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#208AEF', alignItems: 'center', justifyContent: 'center' },
  logoIconText: { color: '#FFFFFF', fontWeight: '900', fontSize: 17 },
  hero: { backgroundColor: '#172C4D', borderRadius: 23, padding: 24, marginBottom: 18 },
  eyebrow: { color: '#83BFFF', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  heroTitle: { color: '#FFFFFF', fontSize: 30, lineHeight: 37, fontWeight: '900', marginTop: 14 },
  heroDescription: { color: '#D0D9E8', fontSize: 14, lineHeight: 21, marginTop: 12 },
  card: { backgroundColor: '#FFFFFF', padding: 20, borderRadius: 20, marginBottom: 14, borderWidth: 1, borderColor: '#E7ECF4' },
  sectionTitle: { color: '#1D2A40', fontSize: 18, fontWeight: '800' },
  helper: { color: '#7B879A', fontSize: 13, marginTop: 6, marginBottom: 12 },
  input: { height: 50, borderWidth: 1, borderColor: '#DCE3EE', borderRadius: 12, paddingHorizontal: 14, color: '#1D2A40', fontSize: 14, marginTop: 12, marginBottom: 12, backgroundColor: '#FBFCFE' },
  button: { minHeight: 49, backgroundColor: '#208AEF', borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginBottom: 10 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  secondaryButton: { backgroundColor: '#E8F2FF', borderWidth: 1, borderColor: '#D6E8FF' },
  secondaryText: { color: '#176FC1' },
  pressed: { opacity: 0.65, transform: [{ scale: 0.97 }] },
  localNote: { color: '#8290A3', fontSize: 11, textAlign: 'center', marginTop: 5 },
  section: { marginTop: 25 },
  category: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4EAF2', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16, marginRight: 9, alignItems: 'center', minWidth: 86 },
  categoryActive: { backgroundColor: '#208AEF', borderColor: '#208AEF' },
  categoryIcon: { fontSize: 21, marginBottom: 5 },
  categoryText: { color: '#647188', fontSize: 12, fontWeight: '700' },
  categoryTextActive: { color: '#FFFFFF' },
  libraryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  searchInput: { height: 47, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4EAF2', borderRadius: 12, paddingHorizontal: 14, marginTop: 12, marginBottom: 13, color: '#1D2A40' },
  empty: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: '#E7ECF4' },
  emptyIcon: { fontSize: 35, marginBottom: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#26344B' },
  emptyText: { color: '#7B879A', textAlign: 'center', padding: 25 },
  videoCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4EAF2', borderRadius: 15, padding: 14, marginBottom: 10 },
  videoMain: { paddingBottom: 8 },
  videoTitle: { color: '#1D2A40', fontSize: 15, fontWeight: '800' },
  videoMeta: { color: '#718099', fontSize: 12, marginTop: 5 },
  videoUrl: { color: '#208AEF', fontSize: 12, marginTop: 7 },
  openText: { color: '#208AEF', fontSize: 12, fontWeight: '800', marginTop: 7 },
  deleteButton: { alignSelf: 'flex-end', paddingVertical: 7, paddingHorizontal: 13, backgroundColor: '#FFF0F0', borderRadius: 9 },
  deleteText: { color: '#C63B3B', fontSize: 12, fontWeight: '800' },
  footer: { textAlign: 'center', color: '#9AA5B5', fontSize: 10, letterSpacing: 1.4, marginTop: 35 },
});
