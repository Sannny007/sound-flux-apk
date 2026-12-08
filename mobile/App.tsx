import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import Slider from "@react-native-community/slider";
import {
  Audio,
  AudioContext,
  AudioTagHandle,
  BiquadFilterNode,
  GainNode,
  MediaElementAudioSourceNode,
  getAudioDuration,
} from "react-native-audio-api";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Track = {
  id: string;
  uri: string;
  title: string;
  size?: number | null;
};

type PresetId =
  | "balanced"
  | "bass"
  | "vocal"
  | "bright"
  | "cinema"
  | "podcast"
  | "custom";
type TabId = "home" | "equalizer" | "library" | "controls" | "about";

type AudioSettings = {
  bass: number;
  voice: number;
  treble: number;
  volume: number;
  preset: PresetId;
};

type AudioGraph = {
  source: MediaElementAudioSourceNode;
  bass: BiquadFilterNode;
  voice: BiquadFilterNode;
  treble: BiquadFilterNode;
  output: GainNode;
};

const STORAGE_KEY = "sound-flux-library-v1";
const SETTINGS_STORAGE_KEY = "sound-flux-settings-v1";
const COLORS = {
  background: "#0B0D13",
  surface: "#131722",
  surfaceRaised: "#1A2030",
  border: "#252C3B",
  text: "#F6F7FB",
  muted: "#8E97AA",
  accent: "#76E5C3",
  accentDeep: "#33B998",
  purple: "#A58BFF",
  orange: "#FFB86C",
  red: "#FF7A8A",
};

const PRESETS: {
  id: Exclude<PresetId, "custom">;
  title: string;
  note: string;
  values: Omit<AudioSettings, "volume" | "preset">;
}[] = [
  {
    id: "balanced",
    title: "Balanced",
    note: "Natural & clear",
    values: { bass: 0, voice: 0, treble: 0 },
  },
  {
    id: "bass",
    title: "Deep bass",
    note: "More low-end",
    values: { bass: 7, voice: 0, treble: 1 },
  },
  {
    id: "vocal",
    title: "Vocal",
    note: "Voices upfront",
    values: { bass: -1, voice: 6, treble: 2 },
  },
  {
    id: "bright",
    title: "Bright",
    note: "Crisp detail",
    values: { bass: 0, voice: 1, treble: 6 },
  },
  {
    id: "cinema",
    title: "Cinema",
    note: "Wide & warm",
    values: { bass: 4, voice: 2, treble: 3 },
  },
  {
    id: "podcast",
    title: "Podcast",
    note: "Speech focus",
    values: { bass: -2, voice: 7, treble: 2 },
  },
];

function Icon({
  name,
  color = COLORS.muted,
  size = 22,
}: {
  name: string;
  color?: string;
  size?: number;
}) {
  const common = {
    fill: "none" as const,
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const paths: Record<string, ReactNode> = {
    home: (
      <Path
        d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"
        {...common}
      />
    ),
    sliders: (
      <>
        <Line x1="4" y1="6" x2="20" y2="6" {...common} />
        <Circle cx="9" cy="6" r="2" {...common} fill={COLORS.background} />
        <Line x1="4" y1="12" x2="20" y2="12" {...common} />
        <Circle cx="15" cy="12" r="2" {...common} fill={COLORS.background} />
        <Line x1="4" y1="18" x2="20" y2="18" {...common} />
        <Circle cx="11" cy="18" r="2" {...common} fill={COLORS.background} />
      </>
    ),
    library: (
      <>
        <Path d="M5 4h13a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z" {...common} />
        <Path
          d="M5 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2M9 8h7M9 12h7"
          {...common}
        />
      </>
    ),
    user: (
      <>
        <Circle cx="12" cy="8" r="4" {...common} />
        <Path d="M4 21a8 8 0 0 1 16 0" {...common} />
      </>
    ),
    play: (
      <Path
        d="m8 5 11 7-11 7z"
        fill={color}
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    ),
    pause: (
      <>
        <Rect
          x="6"
          y="4"
          width="4"
          height="16"
          rx="1"
          fill={color}
          stroke={color}
        />
        <Rect
          x="14"
          y="4"
          width="4"
          height="16"
          rx="1"
          fill={color}
          stroke={color}
        />
      </>
    ),
    next: (
      <>
        <Path
          d="m5 5 10 7-10 7z"
          fill={color}
          stroke={color}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Line x1="19" y1="5" x2="19" y2="19" stroke={color} strokeWidth={2} />
      </>
    ),
    previous: (
      <>
        <Path
          d="m19 5-10 7 10 7z"
          fill={color}
          stroke={color}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Line x1="5" y1="5" x2="5" y2="19" stroke={color} strokeWidth={2} />
      </>
    ),
    plus: (
      <>
        <Line x1="12" y1="5" x2="12" y2="19" {...common} />
        <Line x1="5" y1="12" x2="19" y2="12" {...common} />
      </>
    ),
    music: (
      <>
        <Path d="M9 18V5l12-2v13" {...common} />
        <Circle cx="6" cy="18" r="3" {...common} />
        <Circle cx="18" cy="16" r="3" {...common} />
      </>
    ),
    headphones: (
      <>
        <Path d="M3 13v-1a9 9 0 0 1 18 0v1" {...common} />
        <Rect x="3" y="13" width="4" height="7" rx="2" {...common} />
        <Rect x="17" y="13" width="4" height="7" rx="2" {...common} />
      </>
    ),
    wifi: (
      <>
        <Path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0m-11 3a5 5 0 0 1 8 0" {...common} />
        <Circle cx="12" cy="19" r="1" fill={color} stroke={color} />
      </>
    ),
    bluetooth: (
      <Path d="m7 7 10 10-5 5V2l5 5L7 17" {...common} />
    ),
    volume: (
      <>
        <Path d="M4 10v4h4l5 4V6l-5 4z" {...common} />
        <Path d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12" {...common} />
      </>
    ),
    settings: (
      <>
        <Circle cx="12" cy="12" r="3" {...common} />
        <Path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.7z" {...common} />
      </>
    ),
    spark: (
      <>
        <Path
          d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"
          {...common}
        />
        <Path
          d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"
          {...common}
        />
      </>
    ),
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {paths[name] ?? paths.music}
    </Svg>
  );
}

function BrandMark({ size = 42 }: { size?: number }) {
  return (
    <LinearGradient
      colors={["#9C86FF", "#43D5B2"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.brandMark,
        { width: size, height: size, borderRadius: size * 0.32 },
      ]}
    >
      <Svg width={size * 0.58} height={size * 0.58} viewBox="0 0 28 28">
        <Path
          d="M4 14h2l2.2-6 4.1 12 3.2-9 2.1 6 1.6-3H24"
          fill="none"
          stroke="#08100F"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </LinearGradient>
  );
}

function WaveMark({ playing }: { playing: boolean }) {
  const heights = [
    16, 27, 21, 37, 25, 44, 30, 52, 33, 43, 24, 36, 20, 29, 15, 23, 12, 19, 10,
    15, 9,
  ];
  return (
    <View style={styles.waveMark}>
      {heights.map((height, index) => (
        <View
          key={index}
          style={[
            styles.waveBar,
            {
              height: playing ? height : Math.max(6, height * 0.42),
              opacity: playing ? 0.6 + (index % 4) * 0.1 : 0.45,
            },
          ]}
        />
      ))}
    </View>
  );
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function openAndroidSettings(
  action: string,
  fallbackAction: string,
  settingName: string,
) {
  void Linking.sendIntent(action).catch(() => {
    void Linking.sendIntent(fallbackAction).catch((error: unknown) => {
      const detail =
        error instanceof Error
          ? error.message
          : "Open Android Settings and locate this setting manually.";
      Alert.alert(`Couldn't open ${settingName}`, detail);
    });
  });
}

export default function App() {
  const audioContext = useMemo(
    () => new AudioContext({ latencyHint: "playback" }),
    [],
  );
  const audioRef = useRef<AudioTagHandle>(null);
  const graphRef = useRef<AudioGraph | null>(null);
  const playOnLoadRef = useRef(false);
  const settingsRef = useRef<AudioSettings>({
    bass: 0,
    voice: 0,
    treble: 0,
    volume: 100,
    preset: "balanced",
  });

  const [tracks, setTracks] = useState<Track[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("home");
  const [settings, setSettings] = useState<AudioSettings>(settingsRef.current);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const activeTrack =
    tracks.find((track) => track.id === activeTrackId) ?? null;

  const applyGraphSettings = useCallback(
    (next: AudioSettings) => {
      const graph = graphRef.current;
      if (!graph) return;
      const now = audioContext.currentTime;
      graph.bass.gain.setTargetAtTime(next.bass, now, 0.06);
      graph.voice.gain.setTargetAtTime(next.voice, now, 0.06);
      graph.treble.gain.setTargetAtTime(next.treble, now, 0.06);
      graph.output.gain.setTargetAtTime(next.volume / 100, now, 0.06);
    },
    [audioContext],
  );

  const resetAudioGraph = useCallback(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graph.source.disconnect();
    graph.bass.disconnect();
    graph.voice.disconnect();
    graph.treble.disconnect();
    graph.output.disconnect();
    graphRef.current = null;
  }, []);

  useEffect(() => {
    settingsRef.current = settings;
    applyGraphSettings(settings);
  }, [settings, applyGraphSettings]);

  useEffect(() => {
    let active = true;
    const restoreLibrary = async () => {
      try {
        const [saved, savedSettings] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(SETTINGS_STORAGE_KEY),
        ]);
        if (!active) return;
        if (saved) {
          const parsed = JSON.parse(saved) as {
            tracks?: Track[];
            activeTrackId?: string | null;
          };
          const savedTracks = Array.isArray(parsed.tracks) ? parsed.tracks : [];
          setTracks(savedTracks);
          setActiveTrackId(
            savedTracks.some((track) => track.id === parsed.activeTrackId)
              ? (parsed.activeTrackId ?? null)
              : (savedTracks[0]?.id ?? null),
          );
        }
        if (savedSettings) {
          try {
            const parsed = JSON.parse(savedSettings) as Partial<AudioSettings>;
            const numberOrDefault = (
              value: unknown,
              fallback: number,
              min: number,
              max: number,
            ) =>
              typeof value === "number" && Number.isFinite(value)
                ? Math.min(max, Math.max(min, value))
                : fallback;
            const preset =
              PRESETS.find((item) => item.id === parsed.preset)?.id ?? "custom";
            setSettings({
              bass: numberOrDefault(parsed.bass, 0, -6, 12),
              voice: numberOrDefault(parsed.voice, 0, -4, 10),
              treble: numberOrDefault(parsed.treble, 0, -6, 10),
              volume: numberOrDefault(parsed.volume, 100, 0, 150),
              preset,
            });
          } catch {
            setErrorMessage(
              "Saved sound settings could not be restored; defaults are in use.",
            );
          }
        }
      } catch {
        Alert.alert(
          "Library could not be restored",
          "Try importing your audio files again.",
        );
      } finally {
        if (active) setIsHydrated(true);
      }
    };

    void restoreLibrary();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ tracks, activeTrackId }),
    ).catch(() => {
      setErrorMessage(
        "Your library could not be saved. Check available device storage.",
      );
    });
  }, [tracks, activeTrackId, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(settings),
      ).catch(() => {
        setErrorMessage("Your sound settings could not be saved.");
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [settings, isHydrated]);

  useEffect(
    () => () => {
      graphRef.current?.source.disconnect();
      graphRef.current?.bass.disconnect();
      graphRef.current?.voice.disconnect();
      graphRef.current?.treble.disconnect();
      graphRef.current?.output.disconnect();
      void audioContext.close();
    },
    [audioContext],
  );

  const pickAudio = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;

      const directory = `${FileSystem.documentDirectory}tracks/`;
      await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
      const imported: Track[] = [];

      for (const [index, asset] of result.assets.entries()) {
        const safeName = asset.name.replace(/[^\w.-]/g, "_");
        const uri = `${directory}${Date.now()}-${index}-${safeName}`;
        await FileSystem.copyAsync({ from: asset.uri, to: uri });
        imported.push({
          id: `${Date.now()}-${index}`,
          uri,
          title: asset.name.replace(/\.[^.]+$/, ""),
          size: asset.size,
        });
      }

      if (imported.length) {
        setTracks((current) => [...imported, ...current]);
        if (!activeTrackId) {
          playOnLoadRef.current = true;
          setActiveTrackId(imported[0].id);
        }
        setActiveTab("library");
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not import those audio files.",
      );
    }
  }, [activeTrackId]);

  const selectTrack = useCallback(
    (track: Track, autoplay = true) => {
      if (track.id === activeTrackId && isLoaded) {
        if (autoplay && !isPlaying) {
          void audioContext.resume();
          audioRef.current?.play();
        }
        return;
      }
      audioRef.current?.pause();
      resetAudioGraph();
      playOnLoadRef.current = autoplay;
      setActiveTrackId(track.id);
      setIsLoaded(false);
      setIsPlaying(false);
      setPosition(0);
      setDuration(0);
      setErrorMessage("");
    },
    [activeTrackId, audioContext, isLoaded, isPlaying, resetAudioGraph],
  );

  const handleAudioLoad = useCallback(() => {
    if (!audioRef.current) return;
    try {
      const source = audioContext.createMediaElementSource(audioRef.current);
      const bass = audioContext.createBiquadFilter();
      bass.type = "lowshelf";
      bass.frequency.value = 120;
      const voice = audioContext.createBiquadFilter();
      voice.type = "peaking";
      voice.frequency.value = 2500;
      voice.Q.value = 0.9;
      const treble = audioContext.createBiquadFilter();
      treble.type = "highshelf";
      treble.frequency.value = 6500;
      const output = audioContext.createGain();

      source.connect(bass);
      bass.connect(voice);
      voice.connect(treble);
      treble.connect(output);
      output.connect(audioContext.destination);
      graphRef.current = { source, bass, voice, treble, output };
      setIsLoaded(true);
      applyGraphSettings(settingsRef.current);

      if (activeTrack) {
        getAudioDuration(activeTrack.uri)
          .then(setDuration)
          .catch((error: unknown) => {
            setErrorMessage(
              error instanceof Error
                ? `Track length unavailable: ${error.message}`
                : "Track length unavailable.",
            );
          });
      }

      if (playOnLoadRef.current) {
        playOnLoadRef.current = false;
        void audioContext.resume();
        audioRef.current.play();
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Audio processing could not start.",
      );
    }
  }, [activeTrack, audioContext, applyGraphSettings]);

  const changeSetting = useCallback(
    (key: keyof Omit<AudioSettings, "preset">, value: number) => {
      setSettings((current) =>
        key === "volume"
          ? { ...current, volume: value }
          : { ...current, [key]: value, preset: "custom" },
      );
    },
    [],
  );

  const applyPreset = useCallback((preset: (typeof PRESETS)[number]) => {
    setSettings((current) => ({
      ...current,
      ...preset.values,
      preset: preset.id,
    }));
  }, []);

  const skipTrack = useCallback(
    (direction: -1 | 1) => {
      if (!tracks.length) return;
      const currentIndex = tracks.findIndex(
        (track) => track.id === activeTrackId,
      );
      const nextIndex =
        (currentIndex + direction + tracks.length) % tracks.length;
      selectTrack(tracks[nextIndex], true);
    },
    [activeTrackId, selectTrack, tracks],
  );

  const togglePlayback = useCallback(() => {
    if (!activeTrack) {
      setActiveTab("library");
      return;
    }
    if (!isLoaded) return;
    if (isPlaying) {
      audioRef.current?.pause();
    } else {
      void audioContext.resume();
      audioRef.current?.play();
    }
  }, [activeTrack, audioContext, isLoaded, isPlaying]);

  const removeAllTracks = useCallback(() => {
    Alert.alert(
      "Clear your library?",
      "Imported tracks will be removed from Sound Flux.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear library",
          style: "destructive",
          onPress: () => {
            audioRef.current?.pause();
            resetAudioGraph();
            setTracks([]);
            setActiveTrackId(null);
            setIsLoaded(false);
            setIsPlaying(false);
            setPosition(0);
            setDuration(0);
            Promise.all(
              tracks.map((track) =>
                FileSystem.deleteAsync(track.uri, { idempotent: true }),
              ),
            ).catch((error: unknown) => {
              const detail =
                error instanceof Error ? error.message : "Please try again.";
              Alert.alert("Some imported files could not be removed", detail);
            });
          },
        },
      ],
    );
  }, [resetAudioGraph, tracks]);

  const handleTrackEnd = useCallback(() => {
    setIsPlaying(false);
    if (tracks.length > 1) skipTrack(1);
  }, [skipTrack, tracks.length]);

  const titles: Record<TabId, string> = {
    home: "Your sound, your way",
    equalizer: "Make it yours",
    library: "Your collection",
    controls: "Device shortcuts",
    about: "A little about us",
  };
  const title = titles[activeTab];

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "left", "right", "bottom"]}
    >
      <StatusBar style="light" />
      {activeTrack ? (
        <View style={styles.audioHost} pointerEvents="none">
          <Audio
            key={activeTrack.uri}
            ref={audioRef}
            source={activeTrack.uri}
            context={audioContext}
            controls={false}
            onLoad={handleAudioLoad}
            onError={(error) => {
              setIsLoaded(false);
              setIsPlaying(false);
              setErrorMessage(`Couldn't play this file: ${error.message}`);
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onPositionChange={(seconds) => setPosition(seconds)}
            onEnded={handleTrackEnd}
          />
        </View>
      ) : null}
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <BrandMark />
          <View>
            <Text style={styles.brandName}>SOUND FLUX</Text>
            <Text style={styles.brandCaption}>PERSONAL AUDIO PLAYER</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open your audio library"
          onPress={() => setActiveTab("library")}
          style={styles.headerButton}
        >
          <Icon name="headphones" color={COLORS.accent} />
        </Pressable>
      </View>

      <ScrollView
        key={activeTab}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeading}>
          <Text style={styles.eyebrow}>SOUND FLUX STUDIO</Text>
          <Text style={styles.pageTitle}>{title}</Text>
        </View>

        {activeTab === "home" && (
          <HomeScreen
            track={activeTrack}
            tracks={tracks}
            isPlaying={isPlaying}
            isLoaded={isLoaded}
            position={position}
            duration={duration}
            volume={settings.volume}
            errorMessage={errorMessage}
            onPick={pickAudio}
            onPlay={togglePlayback}
            onNext={() => skipTrack(1)}
            onPrevious={() => skipTrack(-1)}
            onSeek={(value) => audioRef.current?.seekToTime(value)}
            onVolume={(value) => changeSetting("volume", value)}
            onSelect={(track) => selectTrack(track)}
            onShowLibrary={() => setActiveTab("library")}
          />
        )}

        {activeTab === "equalizer" && (
          <EqualizerScreen
            settings={settings}
            isPlaying={isPlaying}
            onSetting={changeSetting}
            onPreset={applyPreset}
          />
        )}

        {activeTab === "library" && (
          <LibraryScreen
            tracks={tracks}
            activeTrackId={activeTrackId}
            isPlaying={isPlaying}
            errorMessage={errorMessage}
            onPick={pickAudio}
            onSelect={(track) => selectTrack(track)}
            onClear={removeAllTracks}
          />
        )}

        {activeTab === "controls" && (
          <ControlsScreen
            onOpenEqualizer={() => setActiveTab("equalizer")}
          />
        )}

        {activeTab === "about" && <AboutScreen />}
      </ScrollView>

      <View style={styles.bottomBar}>
        <TabButton
          label="Home"
          name="home"
          active={activeTab === "home"}
          onPress={() => setActiveTab("home")}
        />
        <TabButton
          label="Sound"
          name="sliders"
          active={activeTab === "equalizer"}
          onPress={() => setActiveTab("equalizer")}
        />
        <TabButton
          label="Library"
          name="library"
          active={activeTab === "library"}
          onPress={() => setActiveTab("library")}
        />
        <TabButton
          label="Control"
          name="settings"
          active={activeTab === "controls"}
          onPress={() => setActiveTab("controls")}
        />
        <TabButton
          label="About"
          name="user"
          active={activeTab === "about"}
          onPress={() => setActiveTab("about")}
        />
      </View>
    </SafeAreaView>
  );
}

function TabButton({
  label,
  name,
  active,
  onPress,
}: {
  label: string;
  name: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={styles.tabButton}
    >
      <Icon
        name={name}
        color={active ? COLORS.accent : COLORS.muted}
        size={21}
      />
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function HomeScreen({
  track,
  tracks,
  isPlaying,
  isLoaded,
  position,
  duration,
  volume,
  errorMessage,
  onPick,
  onPlay,
  onNext,
  onPrevious,
  onSeek,
  onVolume,
  onSelect,
  onShowLibrary,
}: {
  track: Track | null;
  tracks: Track[];
  isPlaying: boolean;
  isLoaded: boolean;
  position: number;
  duration: number;
  volume: number;
  errorMessage: string;
  onPick: () => void;
  onPlay: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSeek: (value: number) => void;
  onVolume: (value: number) => void;
  onSelect: (track: Track) => void;
  onShowLibrary: () => void;
}) {
  return (
    <>
      <LinearGradient
        colors={["#1E2940", "#171A2A", "#131722"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.playerCard}
      >
        <View style={styles.cardTopline}>
          <View style={styles.playingPill}>
            <View
              style={[styles.statusDot, isPlaying && styles.statusDotActive]}
            />
            <Text style={styles.playingLabel}>
              {isPlaying ? "NOW PLAYING" : "SOUND SESSION"}
            </Text>
          </View>
          <Icon name="spark" color={COLORS.purple} size={20} />
        </View>
        <View style={styles.artwork}>
          <LinearGradient
            colors={["#223C45", "#272341", "#172029"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.artworkGlow} />
          <WaveMark playing={isPlaying} />
          <View style={styles.artworkLogo}>
            <BrandMark size={38} />
          </View>
          <Text style={styles.artworkType}>S F / AUDIO</Text>
        </View>
        {track ? (
          <>
            <View style={styles.trackDetails}>
              <View style={styles.trackTitleWrap}>
                <Text numberOfLines={1} style={styles.trackTitle}>
                  {track.title}
                </Text>
                <Text style={styles.trackSubtitle}>
                  LOCAL FILE · SOUND ENHANCED
                </Text>
              </View>
              <Icon name="music" color={COLORS.accent} size={20} />
            </View>
            <Slider
              style={styles.seekSlider}
              minimumValue={0}
              maximumValue={Math.max(duration, 1)}
              value={Math.min(position, duration || 0)}
              minimumTrackTintColor={COLORS.accent}
              maximumTrackTintColor="#394052"
              thumbTintColor={COLORS.accent}
              disabled={!isLoaded}
              onSlidingComplete={onSeek}
            />
            <View style={styles.timeRow}>
              <Text style={styles.timeLabel}>{formatTime(position)}</Text>
              <Text style={styles.timeLabel}>{formatTime(duration)}</Text>
            </View>
            <View style={styles.transport}>
              <Pressable
                accessibilityLabel="Previous track"
                onPress={onPrevious}
                style={styles.transportSide}
              >
                <Icon name="previous" color="#D8DDE9" size={23} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? "Pause" : "Play"}
                onPress={onPlay}
                disabled={!isLoaded}
                style={[
                  styles.playButton,
                  !isLoaded && styles.playButtonDisabled,
                ]}
              >
                <Icon
                  name={isPlaying ? "pause" : "play"}
                  color={COLORS.background}
                  size={25}
                />
              </Pressable>
              <Pressable
                accessibilityLabel="Next track"
                onPress={onNext}
                style={styles.transportSide}
              >
                <Icon name="next" color="#D8DDE9" size={23} />
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles.emptyPlayer}>
            <Text style={styles.emptyTitle}>Ready when you are</Text>
            <Text style={styles.emptySubtitle}>
              Choose a song from your device to begin.
            </Text>
            <Pressable onPress={onPick} style={styles.importButton}>
              <Icon name="plus" color={COLORS.background} size={19} />
              <Text style={styles.importButtonText}>Choose audio</Text>
            </Pressable>
          </View>
        )}
      </LinearGradient>

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {track ? (
        <View style={styles.volumeCard}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.sectionIcon}>
              <Icon name="headphones" color={COLORS.accent} size={18} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.sectionTitle}>Output level</Text>
              <Text style={styles.sectionCaption}>
                Sound Flux output only · boost carefully
              </Text>
            </View>
            <Text style={styles.valueText}>{Math.round(volume)}%</Text>
          </View>
          <Slider
            style={styles.controlSlider}
            minimumValue={0}
            maximumValue={150}
            step={1}
            value={volume}
            minimumTrackTintColor={COLORS.accent}
            maximumTrackTintColor="#303849"
            thumbTintColor={COLORS.accent}
            onValueChange={onVolume}
          />
          <View style={styles.sliderEnds}>
            <Text style={styles.sliderEndText}>0%</Text>
            <Text style={styles.sliderEndText}>150%</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Your library</Text>
          <Text style={styles.sectionCaption}>
            {tracks.length} {tracks.length === 1 ? "track" : "tracks"} on this
            device
          </Text>
        </View>
        <Pressable
          onPress={tracks.length ? onShowLibrary : onPick}
          style={styles.textButton}
        >
          <Text style={styles.textButtonText}>
            {tracks.length ? "See all" : "Add music"}
          </Text>
          <Icon
            name={tracks.length ? "next" : "plus"}
            color={COLORS.accent}
            size={17}
          />
        </Pressable>
      </View>
      {tracks.length ? (
        tracks
          .slice(0, 3)
          .map((item, index) => (
            <TrackRow
              key={item.id}
              track={item}
              active={item.id === track?.id}
              playing={item.id === track?.id && isPlaying}
              index={index}
              onPress={() => onSelect(item)}
            />
          ))
      ) : (
        <Pressable onPress={onPick} style={styles.firstTrackCard}>
          <View style={styles.addCircle}>
            <Icon name="plus" color={COLORS.accent} />
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.firstTrackTitle}>Bring your music in</Text>
            <Text style={styles.firstTrackCaption}>
              Select audio stored on your phone
            </Text>
          </View>
          <Icon name="next" color={COLORS.muted} size={18} />
        </Pressable>
      )}
    </>
  );
}

function EqualizerScreen({
  settings,
  isPlaying,
  onSetting,
  onPreset,
}: {
  settings: AudioSettings;
  isPlaying: boolean;
  onSetting: (key: keyof Omit<AudioSettings, "preset">, value: number) => void;
  onPreset: (preset: (typeof PRESETS)[number]) => void;
}) {
  return (
    <>
      <LinearGradient colors={["#1C2638", "#151A26"]} style={styles.eqHero}>
        <View style={styles.eqHeroTop}>
          <View>
            <Text style={styles.eyebrow}>LIVE AUDIO GRAPH</Text>
            <Text style={styles.eqHeroTitle}>Fine-tune the feeling.</Text>
          </View>
          <View style={styles.liveTag}>
            <View
              style={[styles.statusDot, isPlaying && styles.statusDotActive]}
            />
            <Text style={styles.liveTagText}>
              {isPlaying ? "LIVE" : "READY"}
            </Text>
          </View>
        </View>
        <WaveMark playing={isPlaying} />
        <Text style={styles.eqHeroCaption}>
          Changes apply to the local track playing in Sound Flux.
        </Text>
      </LinearGradient>

      <View style={styles.card}>
        <View style={styles.sectionHeaderInside}>
          <View>
            <Text style={styles.sectionTitle}>Sound profiles</Text>
            <Text style={styles.sectionCaption}>
              A starting point for your listening
            </Text>
          </View>
          <Icon name="spark" color={COLORS.purple} size={21} />
        </View>
        <View style={styles.presetGrid}>
          {PRESETS.map((preset, index) => (
            <Pressable
              key={preset.id}
              onPress={() => onPreset(preset)}
              style={[
                styles.presetCard,
                settings.preset === preset.id && styles.presetCardActive,
              ]}
            >
              <View
                style={[
                  styles.presetNumber,
                  index % 2 === 0 ? styles.presetMint : styles.presetViolet,
                ]}
              >
                <Text
                  style={[
                    styles.presetNumberText,
                    index % 2 !== 0 && styles.presetNumberViolet,
                  ]}
                >
                  {String(index + 1).padStart(2, "0")}
                </Text>
              </View>
              <Text
                style={[
                  styles.presetTitle,
                  settings.preset === preset.id && styles.presetTitleActive,
                ]}
              >
                {preset.title}
              </Text>
              <Text style={styles.presetNote}>{preset.note}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeaderInside}>
          <View>
            <Text style={styles.sectionTitle}>Manual tuning</Text>
            <Text style={styles.sectionCaption}>
              Small changes can make a big difference
            </Text>
          </View>
          <Icon name="sliders" color={COLORS.accent} size={20} />
        </View>
        <SoundSlider
          title="Bass"
          detail="Low frequencies"
          value={settings.bass}
          min={-6}
          max={12}
          color={COLORS.accent}
          onChange={(v) => onSetting("bass", v)}
        />
        <SoundSlider
          title="Vocal clarity"
          detail="Speech & presence"
          value={settings.voice}
          min={-4}
          max={10}
          color={COLORS.purple}
          onChange={(v) => onSetting("voice", v)}
        />
        <SoundSlider
          title="Treble"
          detail="High-frequency detail"
          value={settings.treble}
          min={-6}
          max={10}
          color={COLORS.orange}
          onChange={(v) => onSetting("treble", v)}
        />
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>
            EQ is processed on your device and only affects audio played inside
            Sound Flux. System-wide processing depends on Android and your
            phone's audio effects. Strong boosts can cause distortion.
          </Text>
        </View>
      </View>
    </>
  );
}

function SoundSlider({
  title,
  detail,
  value,
  min,
  max,
  color,
  onChange,
}: {
  title: string;
  detail: string;
  value: number;
  min: number;
  max: number;
  color: string;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.soundControl}>
      <View style={styles.soundControlHeader}>
        <View>
          <Text style={styles.controlTitle}>{title}</Text>
          <Text style={styles.controlDetail}>{detail}</Text>
        </View>
        <Text style={[styles.valueText, { color }]}>
          {value > 0 ? "+" : ""}
          {value} dB
        </Text>
      </View>
      <Slider
        style={styles.controlSlider}
        minimumValue={min}
        maximumValue={max}
        step={1}
        value={value}
        minimumTrackTintColor={color}
        maximumTrackTintColor="#303849"
        thumbTintColor={color}
        onValueChange={onChange}
      />
      <View style={styles.sliderEnds}>
        <Text style={styles.sliderEndText}>{min} dB</Text>
        <Text style={styles.sliderEndText}>{max} dB</Text>
      </View>
    </View>
  );
}

function LibraryScreen({
  tracks,
  activeTrackId,
  isPlaying,
  errorMessage,
  onPick,
  onSelect,
  onClear,
}: {
  tracks: Track[];
  activeTrackId: string | null;
  isPlaying: boolean;
  errorMessage: string;
  onPick: () => void;
  onSelect: (track: Track) => void;
  onClear: () => void;
}) {
  return (
    <>
      <LinearGradient
        colors={["#1C2638", "#151A26"]}
        style={styles.libraryBanner}
      >
        <View style={styles.libraryBannerIcon}>
          <Icon name="music" color={COLORS.accent} size={23} />
        </View>
        <View style={styles.flexOne}>
          <Text style={styles.libraryBannerTitle}>Your music, kept yours.</Text>
          <Text style={styles.libraryBannerCaption}>
            Files stay on your device. Nothing is uploaded.
          </Text>
        </View>
      </LinearGradient>
      <Pressable onPress={onPick} style={styles.addMusicButton}>
        <LinearGradient
          colors={["#8BF0D0", "#4FD0AC"]}
          style={styles.addMusicGradient}
        >
          <Icon name="plus" color="#08100F" size={21} />
          <Text style={styles.addMusicText}>Import audio files</Text>
        </LinearGradient>
      </Pressable>
      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>All tracks</Text>
          <Text style={styles.sectionCaption}>
            {tracks.length} saved locally
          </Text>
        </View>
        {tracks.length ? (
          <Pressable onPress={onClear}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {tracks.length ? (
        tracks.map((track, index) => (
          <TrackRow
            key={track.id}
            track={track}
            active={track.id === activeTrackId}
            playing={track.id === activeTrackId && isPlaying}
            index={index}
            onPress={() => onSelect(track)}
          />
        ))
      ) : (
        <View style={styles.emptyLibrary}>
          <View style={styles.emptyLibraryIcon}>
            <Icon name="library" color={COLORS.accent} size={28} />
          </View>
          <Text style={styles.emptyLibraryTitle}>
            Nothing in your library yet
          </Text>
          <Text style={styles.emptyLibraryCopy}>
            Import a song or podcast from your device to get started.
          </Text>
        </View>
      )}
    </>
  );
}

function TrackRow({
  track,
  active,
  playing,
  index,
  onPress,
}: {
  track: Track;
  active: boolean;
  playing: boolean;
  index: number;
  onPress: () => void;
}) {
  const artColors = [
    ["#21463F", "#152429"],
    ["#382B55", "#211D32"],
    ["#563B32", "#292127"],
    ["#244058", "#1B2432"],
  ] as const;
  const colors = artColors[index % artColors.length];

  return (
    <Pressable
      onPress={onPress}
      style={[styles.trackRow, active && styles.trackRowActive]}
    >
      <LinearGradient colors={[...colors]} style={styles.trackThumb}>
        <Icon
          name={playing ? "pause" : "music"}
          color={COLORS.accent}
          size={19}
        />
      </LinearGradient>
      <View style={styles.trackRowDetails}>
        <Text
          numberOfLines={1}
          style={[styles.trackRowTitle, active && styles.trackTitleActive]}
        >
          {track.title}
        </Text>
        <Text style={styles.trackRowCaption}>
          {playing ? "NOW PLAYING" : "LOCAL AUDIO"}
        </Text>
      </View>
      <View style={styles.trackIndex}>
        {playing ? (
          <View style={styles.statusDotActive} />
        ) : (
          <Text style={styles.trackIndexText}>
            {String(index + 1).padStart(2, "0")}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function AboutScreen() {
  return (
    <>
      <LinearGradient
        colors={["#253443", "#171A2A", "#131722"]}
        style={styles.aboutCard}
      >
        <View style={styles.aboutMark}>
          <BrandMark size={62} />
        </View>
        <Text style={styles.aboutKicker}>SOUND FLUX · ANDROID</Text>
        <Text style={styles.aboutTitle}>
          A better kind of{"\n"}listening space.
        </Text>
        <Text style={styles.aboutDescription}>
          A personal audio player made for the music you already own. Tune each
          track, keep your library close, and enjoy listening your way.
        </Text>
      </LinearGradient>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>MADE WITH CARE</Text>
        <Text style={styles.creatorCredit}>
          Made with ❤️ by Sanny Kumar Sharma
        </Text>
        <View style={styles.aboutDivider} />
        <View style={styles.aboutPoint}>
          <Icon name="headphones" color={COLORS.accent} size={19} />
          <Text style={styles.aboutPointText}>
            Audio is processed locally on your device.
          </Text>
        </View>
        <View style={styles.aboutPoint}>
          <Icon name="music" color={COLORS.purple} size={19} />
          <Text style={styles.aboutPointText}>
            Only files you choose are added to your library.
          </Text>
        </View>
        <View style={styles.aboutPoint}>
          <Icon name="spark" color={COLORS.orange} size={19} />
          <Text style={styles.aboutPointText}>Sound Flux v1.0.1</Text>
        </View>
      </View>
    </>
  );
}

function ControlsScreen({
  onOpenEqualizer,
}: {
  onOpenEqualizer: () => void;
}) {
  return (
    <>
      <LinearGradient
        colors={["#1C2638", "#151A26"]}
        style={styles.controlHero}
      >
        <View style={styles.controlHeroIcon}>
          <Icon name="settings" color={COLORS.accent} size={25} />
        </View>
        <Text style={styles.controlHeroTitle}>Your device, one tap away.</Text>
        <Text style={styles.controlHeroCaption}>
          Open Android controls from Sound Flux. System settings remain managed
          by your phone.
        </Text>
      </LinearGradient>

      <View style={styles.card}>
        <View style={styles.sectionHeaderInside}>
          <View>
            <Text style={styles.sectionTitle}>Phone settings</Text>
            <Text style={styles.sectionCaption}>
              Android opens the relevant control
            </Text>
          </View>
        </View>
        <ControlAction
          icon="wifi"
          title="Internet"
          detail="Wi-Fi and mobile data controls"
          onPress={() =>
            openAndroidSettings(
              "android.settings.panel.action.INTERNET_CONNECTIVITY",
              "android.settings.WIRELESS_SETTINGS",
              "Internet settings",
            )
          }
        />
        <ControlAction
          icon="bluetooth"
          title="Bluetooth"
          detail="Connect or manage audio devices"
          onPress={() =>
            openAndroidSettings(
              "android.settings.BLUETOOTH_SETTINGS",
              "android.settings.SETTINGS",
              "Bluetooth settings",
            )
          }
        />
        <ControlAction
          icon="volume"
          title="Volume"
          detail="Open Android's volume panel"
          onPress={() =>
            openAndroidSettings(
              "android.settings.panel.action.VOLUME",
              "android.settings.SOUND_SETTINGS",
              "volume controls",
            )
          }
        />
        <ControlAction
          icon="headphones"
          title="Sound enhancement"
          detail="Look for Vivo audio effects in Sound settings"
          onPress={() =>
            openAndroidSettings(
              "android.settings.SOUND_SETTINGS",
              "android.settings.SETTINGS",
              "sound settings",
            )
          }
        />
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={onOpenEqualizer}
        style={styles.controlEqualizerButton}
      >
        <View style={styles.controlIcon}>
          <Icon name="sliders" color={COLORS.accent} size={21} />
        </View>
        <View style={styles.flexOne}>
          <Text style={styles.sectionTitle}>Sound Flux equalizer</Text>
          <Text style={styles.sectionCaption}>
            Adjust audio played inside Sound Flux
          </Text>
        </View>
        <Icon name="next" color={COLORS.accent} size={18} />
      </Pressable>

      <View style={styles.noticeBox}>
        <Text style={styles.noticeText}>
          Android may require you to confirm or change a setting. Sound Flux
          cannot directly switch mobile data or apply its EQ to other apps.
        </Text>
      </View>
    </>
  );
}

function ControlAction({
  icon,
  title,
  detail,
  onPress,
}: {
  icon: string;
  title: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={styles.controlAction}
    >
      <View style={styles.controlIcon}>
        <Icon name={icon} color={COLORS.accent} size={20} />
      </View>
      <View style={styles.flexOne}>
        <Text style={styles.controlActionTitle}>{title}</Text>
        <Text style={styles.controlActionDetail}>{detail}</Text>
      </View>
      <Icon name="next" color={COLORS.muted} size={17} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  audioHost: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 9,
    paddingBottom: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerBrand: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandMark: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  brandName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 2.4,
  },
  brandCaption: {
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.4,
    marginTop: 3,
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 30 },
  pageHeading: { marginTop: 2, marginBottom: 18 },
  eyebrow: {
    color: COLORS.accent,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  pageTitle: {
    color: COLORS.text,
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginTop: 6,
  },
  playerCard: {
    borderWidth: 1,
    borderColor: "#283143",
    borderRadius: 28,
    padding: 18,
    overflow: "hidden",
  },
  cardTopline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  playingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#0E131E",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#2A3344",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: "#627086",
  },
  statusDotActive: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: COLORS.accent,
  },
  playingLabel: {
    color: "#AAB3C3",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  artwork: {
    height: 190,
    marginTop: 15,
    borderRadius: 20,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1B2531",
  },
  artworkGlow: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 80,
    backgroundColor: "#42D6B2",
    opacity: 0.08,
    transform: [{ scaleX: 1.4 }],
  },
  waveMark: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  waveBar: { width: 3, borderRadius: 3, backgroundColor: COLORS.accent },
  artworkLogo: { position: "absolute", top: 14, left: 14 },
  artworkType: {
    position: "absolute",
    bottom: 14,
    right: 15,
    color: "#8B96A8",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  trackDetails: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 18,
  },
  trackTitleWrap: { flex: 1, marginRight: 12 },
  trackTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  trackSubtitle: {
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.1,
    marginTop: 5,
  },
  seekSlider: { height: 34, marginHorizontal: -8, marginTop: 10 },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -4,
  },
  timeLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontVariant: ["tabular-nums"],
  },
  transport: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 31,
    marginTop: 17,
    marginBottom: 4,
  },
  transportSide: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  playButton: {
    width: 58,
    height: 58,
    borderRadius: 22,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.accent,
    shadowOpacity: 0.25,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  playButtonDisabled: { opacity: 0.45 },
  emptyPlayer: { alignItems: "center", paddingTop: 18, paddingBottom: 10 },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "700",
    marginTop: 6,
  },
  emptySubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 7,
    textAlign: "center",
  },
  importButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    paddingHorizontal: 17,
    paddingVertical: 12,
    marginTop: 18,
  },
  importButtonText: { color: "#08100F", fontSize: 12, fontWeight: "800" },
  errorBanner: {
    backgroundColor: "#2B1D29",
    borderWidth: 1,
    borderColor: "#623643",
    borderRadius: 13,
    padding: 12,
    marginTop: 12,
  },
  errorText: { color: "#FFC2C7", fontSize: 11, lineHeight: 16 },
  volumeCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 15,
    marginTop: 13,
  },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  sectionIcon: {
    width: 34,
    height: 34,
    backgroundColor: "#19312F",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  flexOne: { flex: 1 },
  sectionTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  sectionCaption: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  valueText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  controlSlider: { height: 36, marginHorizontal: -8 },
  sliderEnds: { flexDirection: "row", justifyContent: "space-between" },
  sliderEndText: { color: "#697488", fontSize: 9 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 25,
    marginBottom: 12,
  },
  textButton: { flexDirection: "row", alignItems: "center", gap: 3 },
  textButtonText: { color: COLORS.accent, fontSize: 11, fontWeight: "700" },
  firstTrackCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: 14,
  },
  addCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#19312F",
    alignItems: "center",
    justifyContent: "center",
  },
  firstTrackTitle: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
  firstTrackCaption: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  eqHero: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#2A3446",
    padding: 18,
    overflow: "hidden",
  },
  eqHeroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  eqHeroTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "700",
    marginTop: 7,
    letterSpacing: -0.4,
  },
  liveTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "#111A24",
  },
  liveTagText: {
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1,
  },
  eqHeroCaption: { color: COLORS.muted, fontSize: 10, marginTop: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    padding: 16,
    marginTop: 14,
  },
  sectionHeaderInside: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 15,
  },
  presetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  presetCard: {
    width: "30.5%",
    minHeight: 100,
    backgroundColor: "#171D29",
    borderWidth: 1,
    borderColor: "#272E3D",
    borderRadius: 15,
    padding: 10,
  },
  presetCardActive: { borderColor: COLORS.accent, backgroundColor: "#172A2A" },
  presetNumber: {
    width: 25,
    height: 24,
    borderRadius: 8,
    backgroundColor: "#1B3B35",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  presetMint: { backgroundColor: "#1B3B35" },
  presetViolet: { backgroundColor: "#2B2545" },
  presetNumberText: { color: COLORS.accent, fontSize: 8, fontWeight: "800" },
  presetNumberViolet: { color: COLORS.purple },
  presetTitle: { color: COLORS.text, fontSize: 10, fontWeight: "700" },
  presetTitleActive: { color: COLORS.accent },
  presetNote: { color: COLORS.muted, fontSize: 8, marginTop: 4 },
  soundControl: {
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#242B39",
  },
  soundControlHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  controlTitle: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
  controlDetail: { color: COLORS.muted, fontSize: 9, marginTop: 4 },
  noticeBox: {
    backgroundColor: "#1A1D29",
    borderWidth: 1,
    borderColor: "#303143",
    borderRadius: 13,
    padding: 12,
    marginTop: 6,
  },
  noticeText: { color: "#A9AFC0", fontSize: 10, lineHeight: 15 },
  libraryBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#2A3446",
  },
  libraryBannerIcon: {
    width: 42,
    height: 42,
    backgroundColor: "#19312F",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  libraryBannerTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  libraryBannerCaption: { color: COLORS.muted, fontSize: 9, marginTop: 5 },
  addMusicButton: { overflow: "hidden", borderRadius: 16, marginTop: 13 },
  addMusicGradient: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  addMusicText: { color: "#08100F", fontSize: 12, fontWeight: "800" },
  clearText: { color: COLORS.red, fontSize: 10, fontWeight: "700" },
  emptyLibrary: {
    alignItems: "center",
    paddingHorizontal: 22,
    paddingVertical: 33,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
  },
  emptyLibraryIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: "#19312F",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyLibraryTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 14,
  },
  emptyLibraryCopy: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 6,
  },
  trackRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    marginBottom: 8,
  },
  trackRowActive: { borderColor: "#37665E", backgroundColor: "#151F25" },
  trackThumb: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  trackRowDetails: { flex: 1 },
  trackRowTitle: { color: "#E8EAF1", fontSize: 11, fontWeight: "700" },
  trackTitleActive: { color: COLORS.accent },
  trackRowCaption: {
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 5,
  },
  trackIndex: { width: 24, alignItems: "center", justifyContent: "center" },
  trackIndexText: { color: "#687286", fontSize: 9, fontWeight: "700" },
  aboutCard: {
    minHeight: 310,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#2A3446",
    padding: 23,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  controlHero: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#2A3446",
    padding: 18,
  },
  controlHeroIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: "#19312F",
    alignItems: "center",
    justifyContent: "center",
  },
  controlHeroTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 14,
  },
  controlHeroCaption: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 7,
  },
  controlAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: "#242B39",
  },
  controlIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#19312F",
    alignItems: "center",
    justifyContent: "center",
  },
  controlActionTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  controlActionDetail: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 4,
  },
  controlEqualizerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    marginTop: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
  },
  aboutMark: { position: "absolute", top: 26, left: 23 },
  aboutKicker: {
    color: COLORS.accent,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.6,
  },
  aboutTitle: {
    color: COLORS.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    letterSpacing: -0.8,
    marginTop: 10,
  },
  aboutDescription: {
    color: "#AEB6C6",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 12,
  },
  creatorCredit: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 12,
  },
  aboutDivider: { height: 1, backgroundColor: "#293040", marginVertical: 15 },
  aboutPoint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  aboutPointText: { color: "#B1B8C6", fontSize: 10, flex: 1 },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingTop: 10,
    paddingHorizontal: 12,
    paddingBottom: 6,
    backgroundColor: "#11151F",
    borderTopWidth: 1,
    borderTopColor: "#252B38",
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 4,
  },
  tabLabel: { color: COLORS.muted, fontSize: 8, fontWeight: "600" },
  tabLabelActive: { color: COLORS.accent, fontWeight: "800" },
});
