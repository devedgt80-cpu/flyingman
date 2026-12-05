import React, { useState } from 'react';
import { getLocalUserProfile } from './lib/localStore';
import { GameSettings, GameStats, QuestionPack, UserProfile } from './types/game';
import { SetupScreen } from './components/SetupScreen';
import { GameScreen } from './components/GameScreen';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ProfileModal } from './components/ProfileModal';
import { CommunityPacksModal } from './components/CommunityPacksModal';
import { GameOverModal } from './components/GameOverModal';
import { OfflineIndicator } from './components/OfflineIndicator';

const DEFAULT_SETTINGS: GameSettings = {
  subject: 'math',
  grade: 5,
  trip: 'medium',
  timeLimit: 0,
  fiftyCardsCount: 3,
  digits: 'ar',
  lesson: '',
  sourceTab: 'smart',
  theme: 'day',
};

export default function App() {
  const [screen, setScreen] = useState<'setup' | 'game'>('setup');
  const [gameSessionId, setGameSessionId] = useState(1);
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem('hero_flight_settings_v3');
      if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    } catch (e) {}
    return DEFAULT_SETTINGS;
  });

  const [userProfile, setUserProfile] = useState<UserProfile>(() => getLocalUserProfile());

  // Modal States
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showCommunityPacks, setShowCommunityPacks] = useState(false);
  const [showGameOver, setShowGameOver] = useState(false);
  const [lastGameResult, setLastGameResult] = useState<{ won: boolean; stats: GameStats } | null>(
    null
  );

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...partial };
      try {
        localStorage.setItem('hero_flight_settings_v3', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const handleStartGame = () => {
    setGameSessionId((prev) => prev + 1);
    setScreen('game');
    setShowGameOver(false);
    setLastGameResult(null);
  };

  const handleGameOver = (won: boolean, stats: GameStats) => {
    setLastGameResult({ won, stats });
    setShowGameOver(true);
  };

  const handleSelectCommunityPack = (pack: QuestionPack) => {
    handleUpdateSettings({
      subject: pack.subject,
      grade: pack.grade,
      lesson: pack.lesson || '',
      selectedPack: pack,
      sourceTab: 'smart',
      customQuestions: pack.questions,
    });
  };

  return (
    <div className="w-full min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col overflow-x-hidden">
      {screen === 'setup' ? (
        <SetupScreen
          settings={settings}
          userProfile={userProfile}
          onUpdateSettings={handleUpdateSettings}
          onStartGame={handleStartGame}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenProfile={() => setShowProfile(true)}
          onOpenCommunityPacks={() => setShowCommunityPacks(true)}
        />
      ) : (
        <GameScreen
          key={gameSessionId}
          settings={settings}
          userProfile={userProfile}
          onGameOver={handleGameOver}
          onRestartGame={handleStartGame}
          onExitToSetup={() => {
            setScreen('setup');
            setShowGameOver(false);
          }}
        />
      )}

      {/* Modals */}
      <LeaderboardModal
        isOpen={showLeaderboard}
        onClose={() => setShowLeaderboard(false)}
        currentUserId={userProfile?.uid}
        defaultSubject={settings.subject}
      />

      <ProfileModal
        isOpen={showProfile}
        onClose={() => setShowProfile(false)}
        userProfile={userProfile}
        onProfileUpdated={(updated) => setUserProfile(updated)}
      />

      <CommunityPacksModal
        isOpen={showCommunityPacks}
        onClose={() => setShowCommunityPacks(false)}
        userProfile={userProfile}
        onSelectPack={handleSelectCommunityPack}
      />

      {lastGameResult && (
        <GameOverModal
          isOpen={showGameOver}
          won={lastGameResult.won}
          stats={lastGameResult.stats}
          settings={settings}
          userProfile={userProfile}
          onProfileUpdated={(updated) => setUserProfile(updated)}
          onPlayAgain={handleStartGame}
          onHome={() => {
            setShowGameOver(false);
            setScreen('setup');
          }}
          onOpenLeaderboard={() => {
            setShowGameOver(false);
            setShowLeaderboard(true);
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
