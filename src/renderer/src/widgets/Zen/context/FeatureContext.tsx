import React, { createContext, useContext, useState } from 'react';

// ── Types ──
export type AgentFeature = 'emulate' | 'code' | 'recon' | null;

export interface EmulateState {
  activeTargetId: string | null;
  targetStates: Record<string, { isActive: boolean; mode?: 'mitm' | 'cdp' | 'frida' }>;
}

export interface CodeState {
  currentProjectId: string | null;
  projectPath: string | null;
  projectName: string | null;
  explorerRoot: string | null;
}

export interface ReconState {
  activeTargetId: string | null;
  targets: Array<{ id: string; title: string; isActive: boolean }>;
}

interface FeatureContextValue {
  activeFeature: AgentFeature;
  setActiveFeature: (feature: AgentFeature) => void;
  emulateState: EmulateState;
  setEmulateState: (state: EmulateState) => void;
  codeState: CodeState;
  setCodeState: (state: CodeState) => void;
  reconState: ReconState;
  setReconState: (state: ReconState) => void;
}

// CONTEXT
const FeatureContext = createContext<FeatureContextValue>({
  activeFeature: null,
  setActiveFeature: () => {},
  emulateState: { activeTargetId: null, targetStates: {} },
  setEmulateState: () => {},
  codeState: { currentProjectId: null, projectPath: null, projectName: null, explorerRoot: null },
  setCodeState: () => {},
  reconState: { activeTargetId: null, targets: [] },
  setReconState: () => {},
});

// ── Hooks ──
export const useAgentFeature = () => useContext(FeatureContext);

export const AgentFeatureScope: React.FC<{ feature: AgentFeature; children: React.ReactNode }> = ({
  feature,
  children,
}) => {
  const value = useContext(FeatureContext);
  return (
    <FeatureContext.Provider value={{ ...value, activeFeature: feature }}>
      {children}
    </FeatureContext.Provider>
  );
};

// ── Components ──
export const FeatureProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeFeature, setActiveFeature] = useState<AgentFeature>(null);
  const [emulateState, setEmulateState] = useState<EmulateState>({
    activeTargetId: null,
    targetStates: {},
  });
  const [codeState, setCodeState] = useState<CodeState>({
    currentProjectId: null,
    projectPath: null,
    projectName: null,
    explorerRoot: null,
  });
  const [reconState, setReconState] = useState<ReconState>({
    activeTargetId: null,
    targets: [],
  });

  return (
    <FeatureContext.Provider
      value={{
        activeFeature,
        setActiveFeature,
        emulateState,
        setEmulateState,
        codeState,
        setCodeState,
        reconState,
        setReconState,
      }}
    >
      {children}
    </FeatureContext.Provider>
  );
};
