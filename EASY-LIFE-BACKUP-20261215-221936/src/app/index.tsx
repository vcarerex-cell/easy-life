import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dbPromise, initializeDatabase } from '../database/db';
import { exportBackupPDF } from '../database/backup';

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

export default function HomeScreen() {
  const [link, setLink] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('All');
  const [videos, setVideos] = useState<Video[]>([]);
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
      Alert.alert('Database error', 'Could not load saved links.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadVideos();
  }, []);

  const saveLink = async () => {
    const value = link.trim();

    if (!value) {
      Alert.alert('Link required', 'Please paste a video link first.');
      return;
    }

    if (!/^https?:\/\/\S+/i.test(value)) {
      Alert.alert('Invalid link', 'Please enter a valid video URL.');
      return;
    }

    let platform = 'Video link';

    if (value.includes('youtube') || value.includes('youtu.be')) {
      platform = 'YouTube';
    } else if (value.includes('instagram')) {
      platform = 'Instagram';
    } else if (value.includes('facebook')) {
      platform = 'Facebook';
    }

    try {
      await initializeDatabase();
      const db = await dbPromise;

      await db.runAsync(
        'INSERT INTO videos (title, url, platform, category) VALUES (?, ?, ?, ?)',
        'New saved video',
        value,
        platform,
        selected === 'All' ? 'Other' : selected
      );

      setLink('');
      await loadVideos();
      Alert.alert('Saved!', 'Your link is permanently saved on this device.');
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Save failed', 'Could not save your link. Please try again.');
    }
  };

  const handlePDFBackup = async () => {
    try {
      await exportBackupPDF();
    } catch (error) {
      console.error('PDF backup error:', error);
      Alert.alert('Backup failed', 'Could not create your PDF backup.');
    }
  };
  const filteredVideos = videos.filter((video) => {
    const matchesCategory =
      selected === 'All' || video.category === selected;

    const matchesSearch =
      video.title.toLowerCase().includes(search.toLowerCase()) ||
      video.url.toLowerCase().includes(search.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>EASY<Text style={styles.logoAccent}> LIFE</Text></Text>
            <Text style={styles.tagline}>Your knowledge, organized.</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>EL</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.heroSmall}>YOUR PERSONAL VIDEO LIBRARY</Text>
          <Text style={styles.heroTitle}>Save it. Organize it.{"\n"}Find it anytime.</Text>
          <Text style={styles.heroDescription}>
            Keep all your favourite videos and useful links in one place.
          </Text>
        </View>

        <View style={styles.addCard}>
          <Text style={styles.cardTitle}>🔗  Save a video link</Text>
          <Text style={styles.cardSubtitle}>
            Paste a YouTube, Instagram or Facebook link below.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Paste your video URL here..."
            placeholderTextColor="#8B91A0"
            value={link}
            onChangeText={setLink}
            autoCapitalize="none"
            keyboardType="url"
          />
          <Pressable style={styles.saveButton} onPress={saveLink}>
            <Text style={styles.saveButtonText}>＋  Save Link</Text>
          </Pressable>
          <Text style={styles.note}>Your links are stored on this device.</Text>
        </View>

        <Pressable
          style={styles.saveButton}
          onPress={handlePDFBackup}
        >
          <Text style={styles.saveButtonText}>📄  Export PDF Backup</Text>
        </Pressable>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Explore Categories</Text>
          <Text style={styles.sectionSubtitle}>Keep everything organized</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {categories.map((item) => (
              <Pressable
                key={item.name}
                onPress={() => setSelected(item.name)}
                style={[
                  styles.category,
                  selected === item.name && styles.categoryActive,
                ]}
              >
                <Text style={styles.categoryIcon}>{item.icon}</Text>
                <Text style={[
                  styles.categoryText,
                  selected === item.name && styles.categoryTextActive,
                ]}>
                  {item.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.videoHeader}>
            <View>
              <Text style={styles.sectionTitle}>My Library</Text>
              <Text style={styles.sectionSubtitle}>
                {videos.length} saved {videos.length === 1 ? 'link' : 'links'}
              </Text>
            </View>
          </View>

          <TextInput
            style={styles.search}
            placeholder="🔍  Search your saved links..."
            placeholderTextColor="#8B91A0"
            value={search}
            onChangeText={setSearch}
          />

          {loading ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Loading your library...</Text>
            </View>
          ) : filteredVideos.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>📂</Text>
              <Text style={styles.emptyTitle}>Your library is empty</Text>
              <Text style={styles.emptyText}>
                Save your first video link and it will appear here.
              </Text>
            </View>
          ) : (
            filteredVideos.map((video) => (
              <View key={video.id} style={styles.videoCard}>
                <Text style={styles.videoIcon}>🎬</Text>
                <View style={styles.videoInfo}>
                  <Text style={styles.videoTitle}>{video.title}</Text>
                  <Text style={styles.videoPlatform}>{video.platform}</Text>
                  <Text style={styles.videoUrl} numberOfLines={1} onPress={() => Linking.openURL(video.url)}>
                    {video.url}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        <Text style={styles.footer}>EASY LIFE • YOUR DIGITAL LIBRARY</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F7FB' },
  header: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: { fontSize: 25, fontWeight: '900', color: '#17213A', letterSpacing: -1 },
  logoAccent: { color: '#6655E8' },
  tagline: { color: '#81889A', fontSize: 12, marginTop: 3 },
  avatar: {
    width: 43, height: 43, borderRadius: 15,
    backgroundColor: '#E9E5FF', alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: '#6655E8', fontWeight: '900', fontSize: 15 },
  hero: {
    marginHorizontal: 18, padding: 24, borderRadius: 24,
    backgroundColor: '#242044', marginBottom: 20,
  },
  heroSmall: { color: '#BDB4FF', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  heroTitle: { color: '#FFFFFF', fontSize: 29, fontWeight: '900', lineHeight: 36, marginTop: 14 },
  heroDescription: { color: '#D0CDE0', fontSize: 13, lineHeight: 20, marginTop: 10 },
  addCard: {
    backgroundColor: '#FFFFFF', marginHorizontal: 18,
    padding: 19, borderRadius: 20, elevation: 2,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#202640' },
  cardSubtitle: { color: '#858B9B', fontSize: 12, marginTop: 7, lineHeight: 19 },
  input: {
    height: 51, borderWidth: 1, borderColor: '#E5E7EF',
    borderRadius: 12, paddingHorizontal: 13, marginTop: 17,
    color: '#202640', fontSize: 13,
  },
  saveButton: {
    backgroundColor: '#6655E8', height: 49, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', marginTop: 11,
  },
  saveButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  note: { color: '#9A9EAA', fontSize: 10, textAlign: 'center', marginTop: 10 },
  section: { marginTop: 27, paddingHorizontal: 18 },
  sectionTitle: { fontSize: 19, color: '#202640', fontWeight: '900' },
  sectionSubtitle: { fontSize: 12, color: '#9298A7', marginTop: 4, marginBottom: 14 },
  category: {
    backgroundColor: '#FFFFFF', borderRadius: 13, paddingVertical: 12,
    paddingHorizontal: 14, marginRight: 9, alignItems: 'center',
    borderWidth: 1, borderColor: '#ECECF3', minWidth: 82,
  },
  categoryActive: { backgroundColor: '#6655E8', borderColor: '#6655E8' },
  categoryIcon: { fontSize: 19, marginBottom: 5 },
  categoryText: { color: '#60677A', fontSize: 11, fontWeight: '700' },
  categoryTextActive: { color: '#FFFFFF' },
  videoHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  search: {
    backgroundColor: '#FFFFFF', height: 48, borderRadius: 12,
    paddingHorizontal: 14, borderWidth: 1, borderColor: '#ECECF3',
    color: '#202640', fontSize: 13, marginBottom: 13,
  },
  empty: {
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 27,
    alignItems: 'center', marginBottom: 20,
  },
  emptyIcon: { fontSize: 35, marginBottom: 10 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#30364B' },
  emptyText: {
    color: '#9298A7', fontSize: 12, textAlign: 'center',
    lineHeight: 19, marginTop: 6,
  },
  videoCard: {
    backgroundColor: '#FFFFFF', borderRadius: 15, padding: 14,
    flexDirection: 'row', alignItems: 'center', marginBottom: 10,
  },
  videoIcon: { fontSize: 27, marginRight: 13 },
  videoInfo: { flex: 1 },
  videoTitle: { color: '#202640', fontWeight: '800', fontSize: 14 },
  videoPlatform: { color: '#6655E8', fontSize: 11, marginTop: 4 },
  videoUrl: { color: '#9298A7', fontSize: 10, marginTop: 4 },
  footer: {
    color: '#A0A4B0', fontSize: 10, textAlign: 'center',
    marginTop: 25, marginBottom: 30, letterSpacing: 1,
  },
});





