import { useEffect, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { EventModal } from './components/EventModal';
import { FoundKingdomModal } from './components/FoundKingdomModal';
import { LeftSidebar } from './components/LeftSidebar';
import { RightDrawer } from './components/RightDrawer';
import { CustomRulerConfig } from './components/RulerDesignerModal';
import { SaveLoadModal } from './components/SaveLoadModal';
import { TitleScreen } from './components/TitleScreen';
import { PlayerAuth, readLocalProfile, PlayerProfile } from './components/PlayerAuth';
import { TopBar } from './components/TopBar';
import { WarModal } from './components/WarModal';
import { WorldMap } from './components/WorldMap';
import { buildDecisionEvent } from './data/events';
import { UI_TEXT } from './data/localization';
import { hasAnySavedCampaign, loadCampaignSlot, saveCampaignSlot } from './engine/saveManager';
import { flyDragonToProvince } from './mods/agot/dragons';
import { createWorldState } from './mods/worldRegistry';
import { moveNavalFleet } from './engine/militaryEngine';
import {
  FeudalPrivilegeKey,
  appeaseFaction,
  appointCouncillor,
  appointRoyalGuard,
  arrangeDynasticMarriage,
  assignArmyCommander,
  bestowHonoraryTitle,
  blockadeEnemyPort,
  boostCouncilTask,
  buildCountyMonument,
  buildFieldSiegeEquipment,
  buildSupplyDepot,
  callAllVassalsToWar,
  callVassalToWar,
  changeLifestyleFocus,
  charterMerchantFleet,
  commissionRegalia,
  convertProvinceFaith,
  createArmyCorps,
  createOrUsurpTitle,
  declareBankruptcyRestructure,
  declareWar,
  demandTributePeaceful,
  demandVassalConversion,
  designateHeir,
  developProvince,
  disbandArmy,
  dispatchTradeCaravan,
  enactCentralizationDecree,
  enactGranariesAndQuarantine,
  enactRoyalDecree,
  establishTradingPost,
  formConfederation,
  fortifyProvince,
  foundCustomTitle,
  generateCourtAudience,
  getCapitalProvince,
  getCrownAuthority,
  getDirectProvinces,
  getPrisonerRansomCost,
  getRealmProvinces,
  getTopLiegeId,
  grantCityCharter,
  grantLandOrTitle,
  grantProvinceToNoble,
  holdCountyFestival,
  hostRoyalTradeFair,
  imprisonVassal,
  investPrivateEstate,
  investTradeRoads,
  issueRoyalPardon,
  launchNavalPatrol,
  moveArmy,
  moveRealmCapital,
  offerVassalization,
  pacifyProvince,
  pacifyRealmControl,
  payRansomForAllyPrisoner,
  promoteProvinceCulture,
  raiseArmy,
  recruitCountyLevies,
  recruitExpertCouncillor,
  recruitMenAtArms,
  recruitPrisonerAsKnight,
  recruitRoyalKnight,
  removeRoyalGuard,
  repayRoyalLoan,
  resetLifestylePerks,
  resolveCourtAudience,
  resolvePeace,
  resupplyArmy,
  revokeVassalTitle,
  setCrownFocus,
  setDiplomaticStance,
  setGovernmentType,
  setLevyPolicy,
  setNobleRightsLaw,
  setPrimaryTitle,
  setTaxPolicy,
  setVassalContract,
  setVassalContractPrivilege,
  setVassalCouncilGuarantee,
  setVassalPowersLaw,
  signTreaty,
  summonGrandEstates,
  takeRoyalLoan,
  tickDay,
  toggleCulturalTolerance,
  toggleDisplayRegalia,
  toggleForbidVassalWars,
  transferWealth,
  unlockLifestylePerk,
  upgradeBuilding,
  upgradeCourtGrandeur,
  upgradeHolding,
} from './engine/simulation';
import { soundFX } from './engine/sound';
import { sendDiscordLog } from './services/discordLogger';
import {
  BookmarkId,
  CasusBelliType,
  ContractTier,
  CouncilRole,
  CouncilTaskId,
  CrownAuthority,
  DecisionId,
  DiplomaticStance,
  EventChoice,
  GameScreen,
  GameState,
  GovernmentType,
  Language,
  LevyPolicy,
  LifestyleKey,
  MapMode,
  MenAtArmsType,
  NobleRightsLaw,
  PeaceOutcome,
  PeaceTermsDemand,
  SchemeType,
  SidebarTab,
  SuccessionLaw,
  TaxPolicy,
  VassalPowersLaw,
  WorldId,
} from './types/game';

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>('realms');
  const [activeTab, setActiveTab] = useState<SidebarTab>('none');
  const [selectedProvinceId, setSelectedProvinceId] = useState<string | null>(null);
  const [selectedHoldingId, setSelectedHoldingId] = useState<string | null>(null);
  const [selectedArmyId, setSelectedArmyId] = useState<string | null>(null);
  const [selectedFleetId, setSelectedFleetId] = useState<string | null>(null);
  const [inspectCharId, setInspectCharId] = useState<string | null>(null);
  const [inspectCharTab, setInspectCharTab] = useState<'overview' | 'lifestyle' | 'realm'>('overview');
  const openCharacterModal = (
    cid: string,
    tab: 'overview' | 'lifestyle' | 'realm' = 'overview'
  ) => {
    setInspectCharTab(tab);
    setInspectCharId(cid);
  };
  const [warModalData, setWarModalData] = useState<{
    warId?: string;
    targetRulerId?: string;
    provinceId?: string;
  } | null>(null);
  const [foundKingdomRank, setFoundKingdomRank] = useState<'kingdom' | 'empire' | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const discordSnapshotRef = useRef<{ chronicle: Set<string>; wars: Set<string>; titleHolders: Record<string, string>; provinceOwners: Record<string, string> } | null>(null);
  const [hasSavedGame, setHasSavedGame] = useState(() => hasAnySavedCampaign());
  const [authProfile, setAuthProfile] = useState<PlayerProfile | null>(() => {
    const saved = readLocalProfile();
    if (!saved) return null;
    try { return sessionStorage.getItem('rule_continent_session') === saved.username ? saved : null; } catch { return null; }
  });

  // Activity feed: forward meaningful campaign changes to the private Discord webhook.
  useEffect(() => {
    if (!gameState || screen !== 'PLAYING') return;
    const chronicle = new Set((gameState.chronicle || []).map((entry) => entry.id));
    const wars = new Set(Object.keys(gameState.wars || {}));
    const titleHolders = Object.fromEntries(Object.entries(gameState.titles || {}).map(([id, title]) => [id, title.holderId || '']));
    const provinceOwners = Object.fromEntries(Object.entries(gameState.provinces || {}).map(([id, province]) => [id, (province as any).holderId || (province as any).ownerId || '']));
    const previous = discordSnapshotRef.current;
    if (!previous) {
      discordSnapshotRef.current = { chronicle, wars, titleHolders, provinceOwners };
      void sendDiscordLog('system', 'بدء حملة جديدة', 'بدأت حملة جديدة في عالم اللعبة.', { العالم: gameState.worldId || 'unknown', التاريخ: `${gameState.date.day}/${gameState.date.month}/${gameState.date.year}` });
      return;
    }
    const characterName = (id: string) => {
      const character = gameState.characters[id];
      return character?.name?.ar || character?.name?.en || id || 'غير معروف';
    };
    for (const entry of gameState.chronicle || []) {
      if (!previous.chronicle.has(entry.id)) {
        const text = entry.text?.ar || entry.text?.en || 'حدث جديد في سجل المملكة.';
        const category = entry.category === 'war' ? 'war' : entry.category === 'realm' ? 'kingdom' : entry.category === 'intrigue' ? 'diplomacy' : 'chronicle';
        void sendDiscordLog(category, 'حدث في سجل المملكة', text, { التاريخ: entry.date, التصنيف: entry.category });
      }
    }
    for (const id of wars) if (!previous.wars.has(id)) {
      const war = gameState.wars[id];
      void sendDiscordLog('war', 'اندلاع حرب جديدة', war.name?.ar || war.name?.en || 'حرب جديدة', { المهاجم: characterName(war.attackerId), المدافع: characterName(war.defenderId), السنة: war.startYear });
    }
    for (const id of previous.wars) if (!wars.has(id)) void sendDiscordLog('war', 'انتهاء حرب', `انتهت الحرب (${id}).`, { التاريخ: `${gameState.date.day}/${gameState.date.month}/${gameState.date.year}` });
    for (const [id, holder] of Object.entries(titleHolders)) {
      const oldHolder = previous.titleHolders[id];
      if (oldHolder !== undefined && oldHolder !== holder && holder) {
        const title = gameState.titles[id];
        void sendDiscordLog('kingdom', 'تغيّر حاكم إقطاعية أو مملكة', title.name?.ar || title.name?.en || id, { الحاكم_السابق: characterName(oldHolder), الحاكم_الجديد: characterName(holder), الرتبة: title.rank });
      }
    }
    for (const [id, owner] of Object.entries(provinceOwners)) {
      const oldOwner = previous.provinceOwners[id];
      if (oldOwner !== undefined && oldOwner !== owner && owner) {
        const province = gameState.provinces[id] as any;
        void sendDiscordLog('kingdom', 'تغيّرت السيطرة على مقاطعة', province.name?.ar || province.name?.en || id, { المالك_السابق: characterName(oldOwner), المالك_الجديد: characterName(owner) });
      }
    }
    discordSnapshotRef.current = { chronicle, wars, titleHolders, provinceOwners };
  }, [gameState, screen]);

  // Sync document dir & lang with active language
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Simulation Game Loop
  useEffect(() => {
    if (screen !== 'PLAYING' || !gameState || gameState.speed === 0 || gameState.activeEvent) {
      return;
    }

    const delays: Record<number, number> = {
      1: 1400,
      2: 850,
      3: 480,
      4: 260,
      5: 135,
    };

    const timer = window.setInterval(() => {
      setGameState((prev) => {
        if (!prev || prev.speed === 0 || prev.activeEvent) return prev;
        const next = tickDay(prev);
        // Yearly autosave on Jan 1 (isolated per world)
        if (next.date.month === 1 && next.date.day === 1) {
          const wKey: WorldId = next.worldId === 'agot' ? 'agot' : 'vanilla';
          const eraSuffix = wKey === 'agot' ? 'AC' : 'AD';
          saveCampaignSlot(
            `autosave_yearly_${wKey}`,
            `${wKey === 'agot' ? 'ويستروس' : 'حفظ تلقائي'} (${next.date.year} ${eraSuffix})`,
            next,
            true
          );
          setHasSavedGame(true);
        }
        // Check Game Over (player has 0 provinces AND is not a playable unlanded exile)
        const playerProvs = getDirectProvinces(next.playerId, next);
        const playerChar = next.characters[next.playerId];
        if (playerProvs.length === 0 && !playerChar?.isUnlandedAdventurer) {
          setScreen('GAME_OVER');
        }
        return next;
      });
    }, delays[gameState.speed] || 400);

    return () => window.clearInterval(timer);
  }, [screen, gameState?.speed, Boolean(gameState?.activeEvent)]);

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2800);
  };

  const handleStartBookmark = (worldId: WorldId, bookmarkId: BookmarkId, rulerId: string) => {
    discordSnapshotRef.current = null;
    const initial = createWorldState(worldId, bookmarkId, rulerId);
    const chosenRuler = initial.characters[rulerId];
    void sendDiscordLog('kingdom', 'تتويج حاكم جديد', `${authProfile?.username || 'لاعب'} بدأ حملته حاكماً لعائلة ${chosenRuler?.dynastyId || 'غير محددة'}.`, { اللاعب: authProfile?.username || 'غير معروف', العائلة: chosenRuler?.dynastyId || 'غير محددة', العالم: worldId, الحقبة: bookmarkId });
    setGameState(initial);
    setActiveTab('none');
    setSelectedProvinceId(null);
    setSelectedHoldingId(null);
    setSelectedArmyId(null);
    setSelectedFleetId(null);
    setScreen('PLAYING');
    soundFX.playChime();
  };

  const handleStartCustom = (worldId: WorldId, bookmarkId: BookmarkId, cfg: CustomRulerConfig) => {
    discordSnapshotRef.current = null;
    const base = createWorldState(worldId, bookmarkId);
    const customId = 'custom_player_ruler';
    const customDynId = 'custom_player_dynasty';
    const year = base.date.year;
    const isValyrian =
      cfg.traits.includes('valyrian_blood') || cfg.culture === 'high_valyrian';

    base.dynasties[customDynId] = {
      id: customDynId,
      name: { ar: cfg.dynastyName, en: cfg.dynastyName },
      motto: {
        ar: worldId === 'agot' ? 'بالنار والدم والفولاذ' : 'بالمجد والحديد',
        en: worldId === 'agot' ? 'By Fire, Blood, and Steel' : 'Through Glory and Steel',
      },
      coa: cfg.coa,
      renown: 150,
      monthlyRenown: 1.0,
      splendorLevel: 1,
      headId: customId,
      unlockedLegacies: [],
    };

    const prevOwnerId = base.provinces[cfg.provinceId]?.ownerId;
    const liegeId = prevOwnerId ? base.characters[prevOwnerId]?.liegeId : undefined;

    base.characters[customId] = {
      id: customId,
      name: { ar: cfg.name, en: cfg.name },
      gender: cfg.gender,
      age: cfg.age,
      birthYear: year - cfg.age,
      alive: true,
      dynastyId: customDynId,
      faith: cfg.faith,
      culture: cfg.culture,
      dna: {
        skinTone: isValyrian ? '#f1dcc7' : '#d7a174',
        hairColor: isValyrian ? '#ece4d3' : '#261e1a',
        hairStyle: 1,
        beardStyle: cfg.gender === 'male' ? 1 : 0,
        eyeColor: isValyrian ? '#6b4cb8' : '#3b2718',
        headgear: cfg.gender === 'female' ? 'circlet' : 'crown',
        outfitColor: cfg.coa.primaryColor,
      },
      attributes: { diplomacy: 10, martial: 11, stewardship: 10, intrigue: 9, learning: 10, prowess: 12 },
      traits: [cfg.education, ...cfg.traits],
      health: 7.0,
      fertility: 0.6,
      stress: 0,
      gold: 250,
      personalWealth: 120,
      prestige: 300,
      piety: 200,
      dread: 10,
      tyranny: 0,
      dragonBlood: undefined,
      liegeId,
      childrenIds: [],
      alliedIds: [],
      claims: [],
      primaryTitleId: `c_${cfg.provinceId}`,
      lifestyleFocus: cfg.focus,
      lifestyleXp: { diplomacy: 0, martial: 0, stewardship: 0, intrigue: 0, learning: 0 },
      unlockedPerks: [],
      opinions: {},
      truces: {},
    };

    if (base.provinces[cfg.provinceId]) {
      base.provinces[cfg.provinceId].ownerId = customId;
      base.provinces[cfg.provinceId].faith = cfg.faith;
      base.provinces[cfg.provinceId].culture = cfg.culture;
    }
    const countyTitleKey = `c_${cfg.provinceId}`;
    if (base.titles[countyTitleKey]) {
      base.titles[countyTitleKey] = {
        ...base.titles[countyTitleKey],
        holderId: customId,
        color: cfg.coa.primaryColor,
        coa: cfg.coa,
      };
    }
    base.councils[customId] = [
      { role: 'chancellor', task: 'domestic_affairs', progress: 0 },
      { role: 'marshal', task: 'organize_army', progress: 0 },
      { role: 'steward', task: 'collect_taxes', progress: 0 },
      { role: 'spymaster', task: 'disrupt_schemes', progress: 0 },
      { role: 'chaplain', task: 'religious_relations', progress: 0 },
    ];
    base.maaPools[customId] = [
      { type: 'armored_footmen', level: 1, currentSoldiers: 100 },
      { type: 'bowmen', level: 1, currentSoldiers: 100 },
    ];
    base.playerId = customId;

    setGameState(base);
    setActiveTab('none');
    setSelectedProvinceId(cfg.provinceId);
    setSelectedHoldingId(null);
    setScreen('PLAYING');
    soundFX.playChime();
  };

  const handleSaveGame = () => {
    if (!gameState) return;
    const pl = gameState.characters[gameState.playerId];
    const slotName = `${pl?.name[lang] || 'حملة'} · ${gameState.date.year}`;
    const ok = saveCampaignSlot('quicksave', slotName, gameState, false);
    if (ok) {
      setHasSavedGame(true);
      showToast(UI_TEXT[lang].savedToast);
      soundFX.playChime();
    } else {
      showToast('Save failed');
    }
  };

  const handleLoadGameState = (loaded: GameState) => {
    discordSnapshotRef.current = null;
    setGameState(loaded);
    setActiveTab('none');
    setSelectedProvinceId(null);
    setSelectedHoldingId(null);
    setSelectedArmyId(null);
    setSelectedFleetId(null);
    setShowSaveModal(false);
    setScreen('PLAYING');
    soundFX.playChime();
  };

  const handleResumeSaved = () => {
    const loaded = loadCampaignSlot();
    if (!loaded) {
      showToast('Could not load saved campaign');
      return;
    }
    handleLoadGameState(loaded);
  };

  const handleEventChoice = (choice: EventChoice) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const p = { ...prev.characters[prev.playerId] };
      const dyn = { ...prev.dynasties[p.dynastyId] };
      const nextChars = { ...prev.characters };
      const nextProvs = { ...prev.provinces };
      const eff = choice.effects;

      if (eff.gold) p.gold = Math.max(0, p.gold + eff.gold);
      if (eff.prestige) p.prestige = Math.max(0, p.prestige + eff.prestige);
      if (eff.piety) p.piety = Math.max(0, p.piety + eff.piety);
      if (eff.stress) p.stress = Math.max(0, Math.min(300, p.stress + eff.stress));
      if (eff.dread) p.dread = Math.min(100, p.dread + eff.dread);
      if (eff.health) p.health = Math.max(1, p.health + eff.health);
      if (eff.renown) dyn.renown += eff.renown;
      if (eff.addTrait && !p.traits.includes(eff.addTrait)) {
        p.traits = [...p.traits, eff.addTrait];
      }
      if (eff.opinionDelta) {
        for (const ch of Object.values(nextChars)) {
          if (ch.alive && ch.liegeId === p.id) {
            nextChars[ch.id] = {
              ...ch,
              opinions: { ...ch.opinions, [p.id]: (ch.opinions[p.id] || 0) + eff.opinionDelta },
            };
          }
        }
      }
      if (eff.devBonus) {
        const cap = getCapitalProvince(p.id, prev);
        if (cap && nextProvs[cap.id]) {
          nextProvs[cap.id] = {
            ...nextProvs[cap.id],
            development: Math.min(100, nextProvs[cap.id].development + eff.devBonus),
          };
        }
      }
      if (eff.fortBonus) {
        for (const pr of Object.values(nextProvs)) {
          if (pr.ownerId === p.id) {
            nextProvs[pr.id] = { ...pr, fortLevel: pr.fortLevel + eff.fortBonus };
          }
        }
      }
      if (eff.healPlagues) {
        for (const pr of Object.values(nextProvs)) {
          if (getTopLiegeId(pr.ownerId, nextChars) === p.id && pr.hasPlague) {
            nextProvs[pr.id] = { ...pr, hasPlague: false, plagueMonths: 0 };
          }
        }
      }
      if (eff.spawnClaimOnProvince) {
        const myProv = getDirectProvinces(p.id, prev)[0];
        const targetNeighbor = myProv?.neighbors.find(
          (nid) => prev.provinces[nid]?.ownerId !== p.id
        );
        if (targetNeighbor && !p.claims.includes(`c_${targetNeighbor}`)) {
          p.claims = [...p.claims, `c_${targetNeighbor}`];
        }
      }

      nextChars[p.id] = p;
      return {
        ...prev,
        characters: nextChars,
        provinces: nextProvs,
        dynasties: { ...prev.dynasties, [dyn.id]: dyn },
        activeEvent: null,
      };
    });
  };

  if (!authProfile) {
    return <PlayerAuth onAuthenticated={(profile) => {
      try { sessionStorage.setItem('rule_continent_session', profile.username); } catch { /* session storage may be disabled */ }
      setAuthProfile(profile);
    }} />;
  }

  if (screen === 'TITLE' || !gameState) {
    return (
      <>
        <TitleScreen
          lang={lang}
          playerName={authProfile.username}
          hasSavedGame={hasSavedGame}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          onStartBookmark={handleStartBookmark}
          onStartCustom={handleStartCustom}
          onResumeSaved={handleResumeSaved}
          onOpenSaveModal={() => setShowSaveModal(true)}
        />
        {showSaveModal && (
          <SaveLoadModal
            lang={lang}
            mode="title"
            onClose={() => {
              setShowSaveModal(false);
              setHasSavedGame(hasAnySavedCampaign());
            }}
            onLoadState={handleLoadGameState}
          />
        )}
      </>
    );
  }

  if (screen === 'GAME_OVER') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0c0e13] p-6">
        <div className="ck-panel max-w-md space-y-4 rounded-xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-[#e8cb74]">
            {UI_TEXT[lang].gameOverTitle}
          </h1>
          <p className="text-sm text-[#cbd5e1]">{UI_TEXT[lang].gameOverDesc}</p>
          <div className="font-mono-num text-lg font-bold text-emerald-400">
            {lang === 'ar' ? 'النقاط التاريخية:' : 'Dynasty Score:'} {gameState.score}
          </div>
          <button
            onClick={() => setScreen('TITLE')}
            className="w-full rounded-lg bg-[#d4af37] py-2.5 text-sm font-bold text-[#111318] hover:bg-[#e5c453]"
          >
            {UI_TEXT[lang].playAgain}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#0e1015]">
      <TopBar
        state={gameState}
        lang={lang}
        muted={muted}
        onToggleMute={() => {
          soundFX.muted = !muted;
          setMuted(!muted);
        }}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onSetSpeed={(s) => setGameState((p) => (p ? { ...p, speed: s } : p))}
        onSaveGame={handleSaveGame}
        onOpenSaveModal={() => setShowSaveModal(true)}
        onExitToMenu={() => {
          setHasSavedGame(hasAnySavedCampaign());
          setScreen('TITLE');
        }}
        onOpenWar={(warId) => setWarModalData({ warId })}
        onOpenTreasury={() => {
          setSelectedProvinceId(null);
          setSelectedHoldingId(null);
          setActiveTab('realm');
        }}
      />

      <main className="relative flex-1 overflow-hidden">
        <WorldMap
          state={gameState}
          lang={lang}
          mapMode={mapMode}
          onChangeMapMode={setMapMode}
          selectedProvinceId={selectedProvinceId}
          selectedHoldingId={selectedHoldingId}
          selectedArmyId={selectedArmyId}
          selectedFleetId={selectedFleetId}
          onSelectProvince={(pid, hid) => {
            setSelectedProvinceId(pid);
            setSelectedHoldingId(hid ?? null);
            setActiveTab('none');
          }}
          onSelectArmy={(aid) => {
            setSelectedArmyId(aid);
            if (aid) setSelectedFleetId(null);
          }}
          onSelectFleet={(fid) => {
            setSelectedFleetId(fid);
            if (fid) setSelectedArmyId(null);
          }}
          onCommandMoveArmy={(armyId, targetPid) =>
            setGameState((p) => (p ? moveArmy(armyId, targetPid, p) : p))
          }
          onCommandMoveFleet={(fleetId, targetPid) =>
            setGameState((p) => (p ? moveNavalFleet(fleetId, targetPid, p) : p))
          }
          onResupplyArmy={(armyId, tier) => {
            setGameState((p) => (p ? resupplyArmy(armyId, tier, p) : p));
            showToast(lang === 'ar' ? 'تم إرسال قافلة الإمدادات إلى الجيش!' : 'Army Resupplied!');
          }}
        />

        <LeftSidebar
          state={gameState}
          lang={lang}
          activeTab={activeTab}
          onSelectTab={(t) => {
            setSelectedProvinceId(null);
            setSelectedHoldingId(null);
            setActiveTab(t);
          }}
          onOpenCharacter={(cid, tab) => openCharacterModal(cid, tab)}
        />

        <RightDrawer
          state={gameState}
          lang={lang}
          activeTab={activeTab}
          selectedProvinceId={selectedProvinceId}
          selectedHoldingId={selectedHoldingId}
          selectedFleetId={selectedFleetId}
          onClose={() => {
            setActiveTab('none');
            setSelectedProvinceId(null);
            setSelectedHoldingId(null);
          }}
          onSelectProvince={(pid) => {
            setSelectedProvinceId(pid);
            setSelectedHoldingId(null);
            if (pid) setActiveTab('none');
          }}
          onSelectHolding={setSelectedHoldingId}
          onOpenCharacter={(cid, tab) => openCharacterModal(cid, tab)}
          onUpgradeBuilding={(pid, bid) =>
            setGameState((p) => (p ? upgradeBuilding(pid, bid, p) : p))
          }
          onUpgradeHolding={(pid, hid) =>
            setGameState((p) => (p ? upgradeHolding(pid, hid, p) : p))
          }
          onRecruitCountyLevies={(pid) => {
            setGameState((p) => (p ? recruitCountyLevies(pid, p) : p));
            showToast(lang === 'ar' ? 'تم تجنيد 250 جندياً من المقاطعة!' : 'Mustered +250 County Levies!');
          }}
          onGrantCityCharter={(pid) => {
            setGameState((p) => (p ? grantCityCharter(pid, p) : p));
            showToast(lang === 'ar' ? 'تم منح الميثاق البلدي وتطوير المقاطعة!' : 'Urban Charter Granted!');
          }}
          onRaiseArmies={() =>
            setGameState((p) => (p ? raiseArmy(p.playerId, p) : p))
          }
          onCreateCorps={(pid) => {
            setGameState((p) => (p ? createArmyCorps(p.playerId, pid, p) : p));
            showToast(lang === 'ar' ? 'تم تشكيل فيلق عسكري جديد!' : 'New Military Corps Formed!');
          }}
          onAssignCommander={(armyId, cmdId) =>
            setGameState((p) => (p ? assignArmyCommander(armyId, cmdId, p) : p))
          }
          onBuildFieldSiege={(armyId) =>
            setGameState((p) => (p ? buildFieldSiegeEquipment(armyId, p) : p))
          }
          onResupplyArmy={(armyId, tier) => {
            setGameState((p) => (p ? resupplyArmy(armyId, tier, p) : p));
            showToast(
              tier === 'royal_convoy'
                ? lang === 'ar'
                  ? 'وصل التموين الملكي الكامل للجيش (+300 جندي)!'
                  : 'Royal Supply Train Arrived (+300 Troops)!'
                : lang === 'ar'
                ? 'وصلت قافلة الإمدادات الميدانية (+45% · +120 جندي)!'
                : 'Field Supply Wagons Arrived (+45% · +120 Troops)!'
            );
          }}
          onBuildSupplyDepot={(pid) => {
            setGameState((p) => (p ? buildSupplyDepot(pid, p) : p));
            showToast(lang === 'ar' ? 'تم بناء مخزن إمداد عسكري دائم!' : 'Military Supply Depot Built!');
          }}
          onDisbandArmy={(aid) => {
            setSelectedArmyId(null);
            setGameState((p) => (p ? disbandArmy(aid, p) : p));
          }}
          onSelectArmyOnMap={(aid) => {
            setSelectedArmyId(aid);
            setSelectedFleetId(null);
            setActiveTab('none');
          }}
          onSelectFleetOnMap={(fid) => {
            setSelectedFleetId(fid);
            setSelectedArmyId(null);
            if (fid) setActiveTab('none');
          }}
          onRecruitMaa={(type: MenAtArmsType) =>
            setGameState((p) => (p ? recruitMenAtArms(p.playerId, type, p) : p))
          }
          onSetTaxPolicy={(policy: TaxPolicy) =>
            setGameState((p) => (p ? setTaxPolicy(policy, p) : p))
          }
          onSetLevyPolicy={(policy: LevyPolicy) =>
            setGameState((p) => (p ? setLevyPolicy(policy, p) : p))
          }
          onSetDiplomaticStance={(stance: DiplomaticStance) =>
            setGameState((p) => (p ? setDiplomaticStance(stance, p) : p))
          }
          onSetCrownFocus={(focus) =>
            setGameState((p) => (p ? setCrownFocus(focus, p) : p))
          }
          onToggleCulturalTolerance={() =>
            setGameState((p) => (p ? toggleCulturalTolerance(p) : p))
          }
          onTakeRoyalLoan={(tier = 'standard') => {
            setGameState((p) => (p ? takeRoyalLoan(p, tier) : p));
            showToast(
              tier === 'war_bond'
                ? lang === 'ar'
                  ? 'تم إصدار سندات حرب ملكية (+350 ذهب للخزينة)'
                  : 'Royal War Bond Issued (+350g)'
                : lang === 'ar'
                ? 'تم إيداع قرض التجار (+180 ذهب للخزينة)'
                : 'Guild Loan Received (+180g)'
            );
          }}
          onRepayRoyalLoan={(source = 'treasury', partialAmount) => {
            setGameState((p) => (p ? repayRoyalLoan(p, source, partialAmount) : p));
            showToast(
              partialAmount
                ? lang === 'ar'
                  ? `تم سداد ${partialAmount} ذهب من ديون المملكة!`
                  : `Repaid ${partialAmount}g toward Royal Debt!`
                : lang === 'ar'
                ? 'تم سداد الدين الملكي بالكامل!'
                : 'Royal Debt Repaid!'
            );
          }}
          onTransferWealth={(direction, amount) => {
            setGameState((p) => (p ? transferWealth(direction, amount, p) : p));
            showToast(
              direction === 'to_treasury'
                ? lang === 'ar'
                  ? `تم تحويل ${amount} ذهب من ثروتك الشخصية إلى خزينة المملكة!`
                  : `Transferred ${amount}g from Personal Wealth to Treasury!`
                : lang === 'ar'
                ? `تم صرف ${amount} ذهب من الخزينة إلى ثروة الحاكم الخاصة`
                : `Withdrew ${amount}g to Ruler Personal Wealth`
            );
          }}
          onInvestPrivateEstate={() => {
            setGameState((p) => (p ? investPrivateEstate(p) : p));
            showToast(lang === 'ar' ? 'تم توسيع ضياع الحاكم الخاصة (+1.6g/ش ثروة شخصية)!' : 'Private Royal Estates Expanded!');
          }}
          onDeclareBankruptcyRestructure={() => {
            setGameState((p) => (p ? declareBankruptcyRestructure(p) : p));
            showToast(lang === 'ar' ? 'تمت تسوية الإفلاس الملكي واستعادة سيولة الخزينة!' : 'Sovereign Debt Restructured — Solvency Restored!');
          }}
          onInvestTradeRoads={() => {
            setGameState((p) => (p ? investTradeRoads(p) : p));
            showToast(lang === 'ar' ? 'تم توسيع شبكة الطرق التجارية!' : 'Royal Trade Roads Expanded!');
          }}
          onPacifyRealm={() => {
            setGameState((p) => (p ? pacifyRealmControl(p) : p));
            showToast(lang === 'ar' ? 'تم بسط الأمن والسيطرة (+20%)' : 'Realm Control Restored (+20%)');
          }}
          onEnactCentralization={() => {
            setGameState((p) => (p ? enactCentralizationDecree(p) : p));
            showToast(lang === 'ar' ? 'صدر مرسوم المركزية (+1 حد الإقطاع)!' : 'Centralization Decree Enacted!');
          }}
          onSummonGrandEstates={() => {
            setGameState((p) => (p ? summonGrandEstates(p) : p));
            showToast(lang === 'ar' ? 'انفضّ مجلس الأعيان بتأييد واسع!' : 'Grand Estates Assembly Held!');
          }}
          onEnactGranariesQuarantine={() => {
            setGameState((p) => (p ? enactGranariesAndQuarantine(p) : p));
            showToast(lang === 'ar' ? 'فُتحت الصوامع وعولجت الأوبئة!' : 'Royal Granaries & Plague Relief Enacted!');
          }}
          onUpgradeCourtGrandeur={() => {
            setGameState((p) => (p ? upgradeCourtGrandeur(p) : p));
            showToast(lang === 'ar' ? 'تمت ترقية عظمة البلاط الملكي!' : 'Royal Court Grandeur Elevated!');
          }}
          onCommissionRegalia={(regaliaId) => {
            setGameState((p) => (p ? commissionRegalia(regaliaId, p) : p));
            showToast(lang === 'ar' ? 'تمت صياغة الأثر الملكي لخزينة التاج!' : 'Royal Regalia Commissioned!');
          }}
          onCreateOrUsurpTitle={(titleId) => {
            setGameState((p) => (p ? createOrUsurpTitle(titleId, p) : p));
            showToast(lang === 'ar' ? 'تم تتويجك باللقب الإقليمي الجديد!' : 'Title Created / Usurped!');
          }}
          onMoveCapital={(provinceId) => {
            setGameState((p) => (p ? moveRealmCapital(provinceId, p) : p));
            showToast(lang === 'ar' ? 'تم نقل عاصمة المملكة الملكية!' : 'Realm Capital Relocated!');
          }}
          onDesignateHeir={(heirId) => {
            setGameState((p) => (p ? designateHeir(heirId, p) : p));
            showToast(lang === 'ar' ? 'تم تعيين ولي العهد الرسمي!' : 'Primary Heir Designated!');
          }}
          onGrantProvince={(provinceId) => {
            setGameState((p) => (p ? grantProvinceToNoble(provinceId, p) : p));
            showToast(lang === 'ar' ? 'تم إقطاع المقاطعة لنبيل موالٍ للتاج!' : 'County Granted to Loyal Noble!');
          }}
          onDevelopProvince={(pid) => {
            setGameState((p) => (p ? developProvince(pid, p) : p));
            showToast(lang === 'ar' ? 'ارتفع تطوير المقاطعة (+2)!' : 'Province Developed (+2)!');
          }}
          onPacifyProvince={(pid) => {
            setGameState((p) => (p ? pacifyProvince(pid, p) : p));
            showToast(lang === 'ar' ? 'ارتفعت السيطرة على المقاطعة (+30%)!' : 'Province Control Raised (+30%)!');
          }}
          onFortifyProvince={(pid) => {
            setGameState((p) => (p ? fortifyProvince(pid, p) : p));
            showToast(lang === 'ar' ? 'تم تعزيز تحصينات القلعة (+1)!' : 'Province Fortified (+1)!');
          }}
          onConvertProvinceFaith={(pid) => {
            setGameState((p) => (p ? convertProvinceFaith(pid, p) : p));
            showToast(lang === 'ar' ? 'تم نشر ديانة الدولة في المقاطعة!' : 'Province Faith Converted!');
          }}
          onPromoteProvinceCulture={(pid) => {
            setGameState((p) => (p ? promoteProvinceCulture(pid, p) : p));
            showToast(lang === 'ar' ? 'اندماج ثقافي ناجح في المقاطعة!' : 'Province Culture Promoted!');
          }}
          onSetVassalContract={(vassalId, field, tier: ContractTier) => {
            setGameState((p) => (p ? setVassalContract(vassalId, field, tier, p) : p));
          }}
          onSetVassalCouncilGuarantee={(vassalId, guaranteed) => {
            setGameState((p) => (p ? setVassalCouncilGuarantee(vassalId, guaranteed, p) : p));
            showToast(
              guaranteed
                ? lang === 'ar'
                  ? 'تم ضمان مقعد للتابع في مجلس الحكم!'
                  : 'Council Seat Right Guaranteed!'
                : lang === 'ar'
                ? 'تم إلغاء ضمان المقعد بالمجلس'
                : 'Council Guarantee Removed'
            );
          }}
          onSetVassalPrivilege={(vassalId, key: FeudalPrivilegeKey, enabled) => {
            setGameState((p) => (p ? setVassalContractPrivilege(vassalId, key, enabled, p) : p));
          }}
          onBestowHonoraryTitle={(vassalId) => {
            setGameState((p) => (p ? bestowHonoraryTitle(vassalId, p) : p));
            showToast(lang === 'ar' ? 'تم منح اللقب الشرفي للتابع (+15 رأي)!' : 'Honorary Title Bestowed (+15 Opinion)!');
          }}
          onDemandVassalConversion={(vassalId) => {
            setGameState((p) => (p ? demandVassalConversion(vassalId, p) : p));
            showToast(lang === 'ar' ? 'تمت مطالبة التابع باعتناق دين الدولة!' : 'Faith Conversion Demanded!');
          }}
          onBuildCountyMonument={(pid) => {
            setGameState((p) => (p ? buildCountyMonument(pid, p) : p));
            showToast(lang === 'ar' ? 'تم تشييد الصرح التاريخي العظيم!' : 'Historical County Monument Built!');
          }}
          onHoldCountyFestival={(pid) => {
            setGameState((p) => (p ? holdCountyFestival(pid, p) : p));
            showToast(lang === 'ar' ? 'انطلق مهرجان الرعية (+سيطرة وعائدات)!' : 'County Festival Held (+Control & Tax)!');
          }}
          onGrantLandOrTitle={(recipientId, target) => {
            setGameState((p) => (p ? grantLandOrTitle(recipientId, target, p) : p));
            showToast(lang === 'ar' ? 'تم منح الأرض واللقب بنجاح!' : 'Land / Title Granted!');
          }}
          onCallVassalToWar={(vassalId, warId) => {
            const res = callVassalToWar(vassalId, warId, gameState);
            setGameState(res.state);
            showToast(res.reason[lang]);
          }}
          onCallAllVassalsToWar={(warId) => {
            const res = callAllVassalsToWar(warId, gameState);
            setGameState(res.state);
            showToast(
              lang === 'ar'
                ? `انضم ${res.joinedCount} من التوابع للحرب، ورفض ${res.refusedCount}!`
                : `${res.joinedCount} vassals joined the war, ${res.refusedCount} refused!`
            );
          }}
          onImprisonVassal={(vassalId) => {
            const res = imprisonVassal(vassalId, gameState);
            setGameState(res.state);
            showToast(
              res.caught
                ? lang === 'ar'
                  ? 'أُلقي القبض على التابع وأُودع في الزنزانة!'
                  : 'Vassal Imprisoned!'
                : res.rebelled
                ? lang === 'ar'
                  ? 'فشل الاعتقال وأعلن التابع التمرد المسلح!'
                  : 'Arrest Failed — Vassal Rose in Rebellion!'
                : lang === 'ar'
                ? 'تعذر اعتقال التابع'
                : 'Cannot imprison vassal'
            );
          }}
          onRevokeVassalTitle={(vassalId, provinceId) => {
            setGameState((p) => (p ? revokeVassalTitle(vassalId, provinceId, p) : p));
            showToast(lang === 'ar' ? 'تمت مصادرة المقاطعة وإعادتها للتاج!' : 'County Title Revoked!');
          }}
          onAppeaseFaction={(factionId, method) => {
            setGameState((p) => (p ? appeaseFaction(factionId, method, p) : p));
            showToast(
              method === 'bribe'
                ? lang === 'ar'
                  ? 'تم استرضاء الفصيل بالهبات المالية!'
                  : 'Faction Leaders Pacified with Gold!'
                : lang === 'ar'
                ? 'تم خفض سلطة التاج وانفضّ الفصيل المتمرد!'
                : 'Crown Authority Lowered — Faction Dissolved!'
            );
          }}
          onRoyalPardon={() => {
            setGameState((p) => (p ? issueRoyalPardon(p) : p));
            showToast(lang === 'ar' ? 'صدر العفو الملكي وتراجع الطغيان (-15)' : 'Royal Pardon Issued (-15 Tyranny)');
          }}
          onSendGift={(targetId) => {
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const tgt = p.characters[targetId];
              if (!tgt || pl.gold < 40) return p;
              soundFX.playCoin();
              return {
                ...p,
                characters: {
                  ...p.characters,
                  [pl.id]: { ...pl, gold: pl.gold - 40 },
                  [tgt.id]: {
                    ...tgt,
                    opinions: { ...tgt.opinions, [pl.id]: (tgt.opinions[pl.id] || 0) + 30 },
                  },
                },
              };
            });
            showToast(lang === 'ar' ? 'تم إرسال الهدية الدبلوماسية (+30 رأي)' : 'Diplomatic Gift Sent (+30 Opinion)');
          }}
          onArrangeMarriage={(targetId) => {
            setGameState((p) => (p ? arrangeDynasticMarriage(targetId, p) : p));
            showToast(lang === 'ar' ? 'تم توثيق المصاهرة والتحالف!' : 'Marriage & Alliance forged!');
          }}
          onSignTreaty={(targetId, type) => {
            setGameState((p) => (p ? signTreaty(p.playerId, targetId, type, p) : p));
            showToast(
              type === 'trade'
                ? lang === 'ar'
                  ? 'تم توقيع معاهدة تجارية!'
                  : 'Trade Treaty Signed!'
                : lang === 'ar'
                ? 'تم توقيع ميثاق عدم اعتداء!'
                : 'Non-Aggression Pact Signed!'
            );
          }}
          onFormConfederation={(targetId) => {
            setGameState((p) => (p ? formConfederation(p.playerId, targetId, p) : p));
            showToast(lang === 'ar' ? 'تم تأسيس اتحاد الممالك!' : 'Kingdom Confederation Formed!');
          }}
          onOfferVassalization={(targetId) => {
            const res = offerVassalization(targetId, gameState);
            setGameState(res.state);
            showToast(
              res.accepted
                ? lang === 'ar'
                  ? 'أقسم الحاكم يمين التبعية والولاء لعرشك!'
                  : 'Ruler accepted vassalage and swore fealty!'
                : lang === 'ar'
                ? 'رفض الحاكم عرض التبعية السلمية (-8 رأي)'
                : 'Ruler declined peaceful vassalization (-8 Op)'
            );
          }}
          onDemandTribute={(targetId) => {
            const res = demandTributePeaceful(targetId, gameState);
            setGameState(res.state);
            showToast(
              res.accepted
                ? lang === 'ar'
                  ? 'وافق الحاكم على دفع الجزية الشهرية تحت حمايتك!'
                  : 'Ruler agreed to pay monthly tribute!'
                : lang === 'ar'
                ? 'رفض الحاكم دفع الجزية السلمية (-10 رأي)'
                : 'Ruler refused tribute demand (-10 Op)'
            );
          }}
          onStartSway={(targetId) => {
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const exists = p.schemes.some(
                (s) => s.ownerId === pl.id && s.targetId === targetId && s.type === 'sway'
              );
              if (exists) return p;
              return {
                ...p,
                schemes: [
                  ...p.schemes,
                  {
                    id: `sch_${Date.now()}`,
                    type: 'sway',
                    ownerId: pl.id,
                    targetId,
                    progress: 0,
                    successChance: 82,
                    secrecy: 85,
                    agentIds: [],
                    discovered: false,
                  },
                ],
              };
            });
            showToast(lang === 'ar' ? 'بدأت حملة الاستمالة الدبلوماسية!' : 'Sway Scheme Initiated!');
          }}
          onOpenFoundKingdom={(initialRank = 'kingdom') => setFoundKingdomRank(initialRank)}
          onSetPrimaryTitle={(titleId) => {
            setGameState((p) => (p ? setPrimaryTitle(titleId, p) : p));
            showToast(lang === 'ar' ? 'تم تعيين اللقب الرئيسي للمملكة!' : 'Primary Realm Title Updated!');
          }}
          onChangeSuccession={(law: SuccessionLaw) =>
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              if (pl.prestige < 150) return p;
              const nextTitles = { ...p.titles };
              for (const t of Object.values(nextTitles)) {
                if (t.holderId === pl.id && t.rank !== 'county') {
                  nextTitles[t.id] = { ...t, successionLaw: law };
                }
              }
              return {
                ...p,
                titles: nextTitles,
                characters: {
                  ...p.characters,
                  [pl.id]: { ...pl, prestige: pl.prestige - 150 },
                },
              };
            })
          }
          onChangeCrownAuthority={(auth: CrownAuthority) =>
            setGameState((p) => {
              if (!p) return p;
              const nextTitles = { ...p.titles };
              for (const t of Object.values(nextTitles)) {
                if (t.holderId === p.playerId && t.rank !== 'county') {
                  nextTitles[t.id] = { ...t, crownAuthority: auth };
                }
              }
              return { ...p, titles: nextTitles };
            })
          }
          onChangeCouncilTask={(role: CouncilRole, task: CouncilTaskId, targetProvId?: string, targetCharId?: string) =>
            setGameState((p) => {
              if (!p) return p;
              const slots = (p.councils[p.playerId] || []).map((s) =>
                s.role === role
                  ? {
                      ...s,
                      task,
                      targetProvinceId: targetProvId ?? s.targetProvinceId,
                      targetCharacterId: targetCharId ?? s.targetCharacterId,
                      progress: s.task === task ? s.progress : 0,
                    }
                  : s
              );
              return { ...p, councils: { ...p.councils, [p.playerId]: slots } };
            })
          }
          onAppointCouncillor={(role: CouncilRole, candidateId: string) => {
            setGameState((p) => (p ? appointCouncillor(role, candidateId, p) : p));
            showToast(lang === 'ar' ? 'تم تعيين عضو جديد في مجلس الدولة!' : 'New Councillor Appointed!');
          }}
          onRecruitExpertCouncillor={(role: CouncilRole) => {
            setGameState((p) => (p ? recruitExpertCouncillor(role, p) : p));
            showToast(lang === 'ar' ? 'تم استدعاء خبير بارع للمجلس!' : 'Expert Councillor Recruited!');
          }}
          onBoostCouncilTask={(role: CouncilRole) => {
            setGameState((p) => (p ? boostCouncilTask(role, p) : p));
            showToast(lang === 'ar' ? 'تم تسريع مهمة المجلس (+50%)!' : 'Council Task Accelerated (+50%)!');
          }}
          onOpenDeclareWar={(targetRulerId, provinceId) =>
            setWarModalData({ targetRulerId, provinceId })
          }
          onOpenWarModal={(warId) => setWarModalData({ warId })}
          onChangeLifestyleFocus={(focus: LifestyleKey, focusId?: string) =>
            setGameState((p) => (p ? changeLifestyleFocus(p, focus, focusId) : p))
          }
          onUnlockPerk={(perkId) =>
            setGameState((p) => (p ? unlockLifestylePerk(p, perkId) : p))
          }
          onTriggerDecision={(decisionId: DecisionId) =>
            setGameState((p) => {
              if (!p) return p;
              const costs: Record<DecisionId, number> = {
                feast: 50,
                wedding: 60,
                tournament: 55,
                hunt: 45,
                pilgrimage: 70,
                royal_progress: 55,
                great_fair: 65,
                patronize_scholars: 50,
                fortify_borders: 85,
                sell_titles: 0,
                reform_army: 75,
                charity_alms: 45,
                hold_court: 25,
                call_crusade: 0,
                unite_realm: 0,
                codify_realm_laws: 85,
                restore_golden_age: 90,
              };
              const cdYears: Record<DecisionId, number> = {
                feast: 2,
                wedding: 3,
                tournament: 3,
                hunt: 2,
                pilgrimage: 5,
                royal_progress: 3,
                great_fair: 3,
                patronize_scholars: 4,
                fortify_borders: 5,
                sell_titles: 3,
                reform_army: 4,
                charity_alms: 2,
                hold_court: 2,
                call_crusade: 5,
                unite_realm: 10,
                codify_realm_laws: 4,
                restore_golden_age: 5,
              };
              const cost = costs[decisionId] || 0;
              const pl = p.characters[p.playerId];
              if (pl.gold < cost || (p.cooldowns[decisionId] || 0) > p.date.year) return p;
              if (decisionId === 'unite_realm' && pl.prestige < 300) return p;
              if (decisionId === 'call_crusade' && (pl.prestige < 120 || pl.piety < 150)) return p;
              if (decisionId === 'codify_realm_laws' && (pl.prestige < 100 || getCrownAuthority(pl.id, p) < 2)) return p;
              const capProv = getCapitalProvince(pl.id, p);
              if (decisionId === 'restore_golden_age' && (pl.piety < 120 || (capProv?.development || 0) < 10)) return p;
              const evt = buildDecisionEvent(decisionId, p);
              return {
                ...p,
                characters: { ...p.characters, [pl.id]: { ...pl, gold: pl.gold - cost } },
                cooldowns: { ...p.cooldowns, [decisionId]: p.date.year + (cdYears[decisionId] || 2) },
                activeEvent: evt,
              };
            })
          }
          onUnlockLegacy={(legacyId, cost) =>
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const dyn = p.dynasties[pl.dynastyId];
              if (!dyn || dyn.renown < cost || dyn.unlockedLegacies.includes(legacyId)) return p;
              soundFX.playChime();
              return {
                ...p,
                dynasties: {
                  ...p.dynasties,
                  [dyn.id]: {
                    ...dyn,
                    renown: dyn.renown - cost,
                    unlockedLegacies: [...dyn.unlockedLegacies, legacyId],
                  },
                },
              };
            })
          }
          onBlackmailHook={(hookId) =>
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              soundFX.playCoin();
              return {
                ...p,
                characters: { ...p.characters, [pl.id]: { ...pl, gold: pl.gold + 75 } },
                hooks: p.hooks.filter((h) => h.id !== hookId),
              };
            })
          }
          onFabricateClaimOnProvince={(pid) =>
            setGameState((p) => {
              if (!p) return p;
              const slots = (p.councils[p.playerId] || []).map((s) =>
                s.role === 'chaplain'
                  ? { ...s, task: 'fabricate_claim' as const, targetProvinceId: pid, progress: 10 }
                  : s
              );
              showToast(
                lang === 'ar'
                  ? 'كلفنا القاضي بتلفيق مطالبة على المقاطعة!'
                  : 'Court Chaplain assigned to fabricate claim!'
              );
              return { ...p, councils: { ...p.councils, [p.playerId]: slots } };
            })
          }
          onRansomPrisoner={(targetId) => {
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const tgt = p.characters[targetId];
              if (!tgt) return p;
              const val = getPrisonerRansomCost(tgt, p);
              soundFX.playCoin();
              return {
                ...p,
                characters: {
                  ...p.characters,
                  [pl.id]: { ...pl, gold: pl.gold + val },
                  [tgt.id]: { ...tgt, prisonerOfId: undefined },
                },
              };
            });
            showToast(lang === 'ar' ? 'تم إطلاق الأسير مقابل الفدية!' : 'Prisoner Ransomed!');
          }}
          onExecutePrisoner={(targetId) => {
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const tgt = p.characters[targetId];
              if (!tgt) return p;
              soundFX.playSword();
              return {
                ...p,
                characters: {
                  ...p.characters,
                  [pl.id]: { ...pl, dread: Math.min(100, pl.dread + 20), tyranny: pl.tyranny + 10 },
                  [tgt.id]: { ...tgt, alive: false, prisonerOfId: undefined },
                },
              };
            });
          }}
          onDispatchCaravan={(corridorId) => {
            setGameState((p) => (p ? dispatchTradeCaravan(corridorId, p) : p));
            showToast(
              lang === 'ar'
                ? 'تم إرسال القافلة التجارية على الطريق!'
                : 'Trade Caravan Dispatched!'
            );
          }}
          onEstablishTradePost={(pid) => {
            setGameState((p) => (p ? establishTradingPost(pid, p) : p));
            showToast(
              lang === 'ar'
                ? 'تم تأسيس خان تجاري دائم في المقاطعة!'
                : 'Permanent Trading Post Established!'
            );
          }}
          onCharterMerchantFleet={() => {
            setGameState((p) => (p ? charterMerchantFleet(p) : p));
            showToast(
              lang === 'ar'
                ? 'أبحر الأسطول التجاري الملكي لجمع الأرباح!'
                : 'Royal Merchant Fleet Chartered!'
            );
          }}
          onHostTradeFair={() => {
            setGameState((p) => (p ? hostRoyalTradeFair(p) : p));
            showToast(
              lang === 'ar'
                ? 'أُقيم السوق التجاري الكبير وامتلأت الخزينة!'
                : 'Royal Trade Fair Held — Treasury Enriched!'
            );
          }}
          onLaunchNavalPatrol={(pid) => {
            setGameState((p) => (p ? launchNavalPatrol(pid, p) : p));
            showToast(
              lang === 'ar'
                ? 'أبحرت الدورية الحربية لحماية الميناء (+1.6g/m)!'
                : 'Naval Patrol Stationed at Harbor (+1.6g/mo)!'
            );
          }}
          onBlockadePort={(pid) => {
            setGameState((p) => (p ? blockadeEnemyPort(pid, p) : p));
            showToast(
              lang === 'ar'
                ? 'تم فرض حصار بحري محكم على ميناء العدو!'
                : 'Enemy Harbor Blockaded!'
            );
          }}
          onGenerateCourtAudience={() => {
            setGameState((p) => (p ? generateCourtAudience(p) : p));
            showToast(
              lang === 'ar'
                ? 'افتُتحت جلسة قاعة العرش لاستقبال الوفود والمطالبات!'
                : 'Throne Room Audience Convened!'
            );
          }}
          onResolveCourtAudience={(entryId, optionId) => {
            setGameState((p) => (p ? resolveCourtAudience(entryId, optionId, p) : p));
            showToast(lang === 'ar' ? 'تم تنفيذ القرار الملكي في قاعة العرش!' : 'Royal Court Ruling Enacted!');
          }}
          onAppointRoyalGuard={(charId) => {
            setGameState((p) => (p ? appointRoyalGuard(charId, p) : p));
            showToast(lang === 'ar' ? 'تم تعيين الفارس في الحرس الملكي الخاص!' : 'Royal Guard Appointed!');
          }}
          onRemoveRoyalGuard={(charId) => {
            setGameState((p) => (p ? removeRoyalGuard(charId, p) : p));
          }}
          onToggleDisplayRegalia={(regaliaId) => {
            setGameState((p) => (p ? toggleDisplayRegalia(regaliaId, p) : p));
          }}
          onEnactRoyalDecree={(decreeId) => {
            setGameState((p) => (p ? enactRoyalDecree(decreeId, p) : p));
            showToast(lang === 'ar' ? 'صدر المرسوم الملكي من قاعة العرش!' : 'Royal Decree Issued!');
          }}
          onSetGovernmentType={(govType: GovernmentType) => {
            setGameState((p) => (p ? setGovernmentType(govType, p) : p));
            showToast(lang === 'ar' ? 'تم تعديل نظام الحكم في الدولة!' : 'Government System Reformed!');
          }}
          onSetVassalPowersLaw={(law: VassalPowersLaw) => {
            setGameState((p) => (p ? setVassalPowersLaw(law, p) : p));
            showToast(lang === 'ar' ? 'تم تحديث قانون صلاحيات التوابع!' : 'Vassal Powers Law Updated!');
          }}
          onSetNobleRightsLaw={(law: NobleRightsLaw) => {
            setGameState((p) => (p ? setNobleRightsLaw(law, p) : p));
            showToast(lang === 'ar' ? 'تم تحديث قانون حقوق النبلاء!' : 'Noble Rights Law Updated!');
          }}
          onToggleForbidVassalWars={() => {
            setGameState((p) => (p ? toggleForbidVassalWars(p) : p));
            showToast(lang === 'ar' ? 'تم تحديث قانون الحروب الداخلية بين التوابع!' : 'Vassal War Law Updated!');
          }}
          onRecruitKnight={() => {
            setGameState((p) => (p ? recruitRoyalKnight(p) : p));
            showToast(lang === 'ar' ? 'تم تجنيد فارس نبيل في صفوف المملكة!' : 'Noble Knight Recruited!');
          }}
          onPayRansomForAlly={(prisonerId) => {
            setGameState((p) => (p ? payRansomForAllyPrisoner(prisonerId, p) : p));
            showToast(lang === 'ar' ? 'تم دفع الفدية وإطلاق سراح الأسير!' : 'Ransom Paid — Noble Freed!');
          }}
          onRecruitPrisonerKnight={(prisonerId) => {
            setGameState((p) => (p ? recruitPrisonerAsKnight(prisonerId, p) : p));
            showToast(lang === 'ar' ? 'تم العفو عن الأسير وتجنيده فارساً في بلاطك!' : 'Captive Recruited as Royal Knight!');
          }}
          onUpdateGameState={(next, toastMsg) => {
            setGameState(next);
            if (toastMsg) showToast(toastMsg);
          }}
          onFlyDragon={(dragonId, provinceId) => {
            setGameState((p) => (p ? flyDragonToProvince(dragonId, p.playerId, provinceId, p) : p));
            const provName = gameState.provinces[provinceId]?.name[lang] || provinceId;
            showToast(
              lang === 'ar'
                ? `حلّق التنين في سماء ${provName}!`
                : `Dragon flew over ${provName}!`
            );
          }}
        />
      </main>

      {/* Modals */}
      {gameState.activeEvent && (
        <EventModal
          event={gameState.activeEvent}
          lang={lang}
          onChoose={handleEventChoice}
        />
      )}

      {inspectCharId && (
        <CharacterModal
          state={gameState}
          charId={inspectCharId}
          initialTab={inspectCharTab}
          lang={lang}
          onClose={() => setInspectCharId(null)}
          onSelectChar={(cid, tab) => openCharacterModal(cid, tab)}
          onChangeLifestyleFocus={(focus, focusId) => {
            setGameState((p) => (p ? changeLifestyleFocus(p, focus, focusId) : p));
            showToast(lang === 'ar' ? 'تم تحديث مسار التخصص!' : 'Lifestyle Focus Updated!');
          }}
          onUnlockPerk={(perkId) => {
            setGameState((p) => (p ? unlockLifestylePerk(p, perkId) : p));
            showToast(lang === 'ar' ? 'تم فتح مهارة جديدة في الشجرة!' : 'Lifestyle Perk Unlocked!');
          }}
          onResetPerks={() => {
            setGameState((p) => (p ? resetLifestylePerks(p) : p));
            showToast(
              lang === 'ar'
                ? 'تمت إعادة ضبط المهارات واسترداد الخبرة (+100 توتر)'
                : 'Perks Reset & XP Refunded (+100 Stress)'
            );
          }}
          onSendGift={(targetId) => {
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const tgt = p.characters[targetId];
              if (!tgt || pl.gold < 40) return p;
              soundFX.playCoin();
              return {
                ...p,
                characters: {
                  ...p.characters,
                  [pl.id]: { ...pl, gold: pl.gold - 40 },
                  [tgt.id]: {
                    ...tgt,
                    opinions: { ...tgt.opinions, [pl.id]: (tgt.opinions[pl.id] || 0) + 30 },
                  },
                },
              };
            });
          }}
          onArrangeMarriage={(targetId) => {
            setGameState((p) => (p ? arrangeDynasticMarriage(targetId, p) : p));
            showToast(lang === 'ar' ? 'تم توثيق المصاهرة والتحالف!' : 'Marriage & Alliance forged!');
          }}
          onStartScheme={(targetId, type: SchemeType) => {
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const exists = p.schemes.some(
                (s) => s.ownerId === pl.id && s.targetId === targetId && s.type === type
              );
              if (exists) return p;
              return {
                ...p,
                schemes: [
                  ...p.schemes,
                  {
                    id: `sch_${Date.now()}`,
                    type,
                    ownerId: pl.id,
                    targetId,
                    progress: 0,
                    successChance: type === 'sway' ? 80 : 62,
                    secrecy: 75,
                    agentIds: [],
                    discovered: false,
                  },
                ],
              };
            });
            setInspectCharId(null);
            setActiveTab('intrigue');
          }}
          onRansomPrisoner={(targetId) => {
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const tgt = p.characters[targetId];
              if (!tgt) return p;
              const val = getPrisonerRansomCost(tgt, p);
              soundFX.playCoin();
              return {
                ...p,
                characters: {
                  ...p.characters,
                  [pl.id]: { ...pl, gold: pl.gold + val },
                  [tgt.id]: { ...tgt, prisonerOfId: undefined },
                },
              };
            });
          }}
          onExecutePrisoner={(targetId) => {
            setGameState((p) => {
              if (!p) return p;
              const pl = p.characters[p.playerId];
              const tgt = p.characters[targetId];
              if (!tgt) return p;
              soundFX.playSword();
              return {
                ...p,
                characters: {
                  ...p.characters,
                  [pl.id]: { ...pl, dread: Math.min(100, pl.dread + 20), tyranny: pl.tyranny + 10 },
                  [tgt.id]: { ...tgt, alive: false, prisonerOfId: undefined },
                },
              };
            });
            setInspectCharId(null);
          }}
          onOpenDeclareWar={(targetId) => {
            const topId = getTopLiegeId(targetId, gameState.characters);
            if (topId === gameState.playerId) return;
            const targetProv = getRealmProvinces(topId, gameState)[0]?.id;
            setWarModalData({ targetRulerId: topId, provinceId: targetProv });
          }}
          onSignTreaty={(targetId, type) => {
            setGameState((p) => (p ? signTreaty(p.playerId, targetId, type, p) : p));
            showToast(
              type === 'trade'
                ? lang === 'ar'
                  ? 'تم توقيع معاهدة تجارية!'
                  : 'Trade Treaty Signed!'
                : lang === 'ar'
                ? 'تم توقيع ميثاق عدم اعتداء!'
                : 'Non-Aggression Pact Signed!'
            );
          }}
          onFormConfederation={(targetId) => {
            setGameState((p) => (p ? formConfederation(p.playerId, targetId, p) : p));
            showToast(lang === 'ar' ? 'تم تأسيس اتحاد الممالك!' : 'Kingdom Confederation Formed!');
          }}
          onOfferVassalization={(targetId) => {
            const res = offerVassalization(targetId, gameState);
            setGameState(res.state);
            showToast(
              res.accepted
                ? lang === 'ar'
                  ? 'أقسم الحاكم يمين التبعية والولاء لعرشك!'
                  : 'Ruler accepted vassalage and swore fealty!'
                : lang === 'ar'
                ? 'رفض الحاكم عرض التبعية السلمية (-8 رأي)'
                : 'Ruler declined peaceful vassalization (-8 Op)'
            );
          }}
          onDemandTribute={(targetId) => {
            const res = demandTributePeaceful(targetId, gameState);
            setGameState(res.state);
            showToast(
              res.accepted
                ? lang === 'ar'
                  ? 'وافق الحاكم على دفع الجزية الشهرية تحت حمايتك!'
                  : 'Ruler agreed to pay monthly tribute!'
                : lang === 'ar'
                ? 'رفض الحاكم دفع الجزية السلمية (-10 رأي)'
                : 'Ruler refused tribute demand (-10 Op)'
            );
          }}
          onGrantLandOrTitle={(recipientId, target) => {
            setGameState((p) => (p ? grantLandOrTitle(recipientId, target, p) : p));
            showToast(lang === 'ar' ? 'تم منح الأرض واللقب بنجاح!' : 'Land / Title Granted!');
          }}
          onAppointCouncillor={(role: CouncilRole, candidateId: string) => {
            setGameState((p) => (p ? appointCouncillor(role, candidateId, p) : p));
            showToast(lang === 'ar' ? 'تم تعيين عضو في مجلس الحكم!' : 'Appointed to Council!');
          }}
          onImprisonVassal={(vassalId) => {
            const res = imprisonVassal(vassalId, gameState);
            setGameState(res.state);
            showToast(
              res.caught
                ? lang === 'ar'
                  ? 'أُلقي القبض على التابع وأُودع في الزنزانة!'
                  : 'Vassal Imprisoned!'
                : res.rebelled
                ? lang === 'ar'
                  ? 'فشل الاعتقال وأعلن التابع التمرد المسلح!'
                  : 'Arrest Failed — Vassal Rose in Rebellion!'
                : lang === 'ar'
                ? 'تعذر اعتقال التابع'
                : 'Cannot imprison vassal'
            );
          }}
          onRevokeVassalTitle={(vassalId, provinceId) => {
            setGameState((p) => (p ? revokeVassalTitle(vassalId, provinceId, p) : p));
            showToast(lang === 'ar' ? 'تمت مصادرة المقاطعة وإعادتها للتاج!' : 'County Title Revoked!');
          }}
          onCallVassalToWar={(vassalId, warId) => {
            const res = callVassalToWar(vassalId, warId, gameState);
            setGameState(res.state);
            showToast(res.reason[lang]);
          }}
        />
      )}

      {warModalData && (
        <WarModal
          state={gameState}
          lang={lang}
          warId={warModalData.warId}
          declareTargetRulerId={warModalData.targetRulerId}
          declareTargetProvinceId={
            warModalData.provinceId ||
            (warModalData.targetRulerId
              ? getRealmProvinces(warModalData.targetRulerId, gameState)[0]?.id
              : undefined)
          }
          onClose={() => setWarModalData(null)}
          onDeclareWar={(defId, cb: CasusBelliType, titleId) =>
            setGameState((p) => (p ? declareWar(p.playerId, defId, cb, titleId, p) : p))
          }
          onResolvePeace={(warId, outcome: PeaceOutcome, demand?: PeaceTermsDemand) =>
            setGameState((p) => (p ? resolvePeace(warId, outcome, p, demand) : p))
          }
          onCallVassalToWar={(vassalId, warId) => {
            const res = callVassalToWar(vassalId, warId, gameState);
            setGameState(res.state);
            showToast(res.reason[lang]);
          }}
          onCallAllVassalsToWar={(warId) => {
            const res = callAllVassalsToWar(warId, gameState);
            setGameState(res.state);
            showToast(
              lang === 'ar'
                ? `انضم ${res.joinedCount} من التوابع للحرب، ورفض ${res.refusedCount}!`
                : `${res.joinedCount} vassals joined the war, ${res.refusedCount} refused!`
            );
          }}
        />
      )}

      {foundKingdomRank && (
        <FoundKingdomModal
          state={gameState}
          lang={lang}
          initialRank={foundKingdomRank}
          onClose={() => setFoundKingdomRank(null)}
          onConfirm={(rank, name, options) => {
            setGameState((p) => (p ? foundCustomTitle(rank, name, p, options) : p));
            showToast(
              lang === 'ar'
                ? `تم تتويجك وتأسيس ${name.ar} بنجاح!`
                : `Proclaimed ${name.en}!`
            );
          }}
        />
      )}

      {showSaveModal && (
        <SaveLoadModal
          lang={lang}
          mode="in_game"
          currentState={gameState}
          onClose={() => {
            setShowSaveModal(false);
            setHasSavedGame(hasAnySavedCampaign());
          }}
          onLoadState={handleLoadGameState}
          onSaveComplete={(msg) => {
            setHasSavedGame(true);
            showToast(msg);
          }}
        />
      )}

      {toast && (
        <div className="ck-panel fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-lg border-[#d4af37] px-4 py-2 text-xs font-bold text-[#e8cb74] shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
