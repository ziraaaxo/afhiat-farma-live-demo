import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const GuideContext = createContext(null);

function buildStepRoute(steps, idx) {
  const step = steps[idx];
  if (!step || !step.route) return null;

  const [rawPath, rawQuery = ''] = step.route.split('?');
  const params = new URLSearchParams(rawQuery);
  const samePathSteps = steps.filter((s) => (s.route || '').split('?')[0] === rawPath);

  const needsModalOpen =
    (rawPath === '/stok-masuk' && samePathSteps.some((s) => String(s.target || '').startsWith('stok-masuk-'))) ||
    (rawPath === '/stok-keluar' && samePathSteps.some((s) => String(s.target || '').startsWith('stok-keluar-')));

  if (needsModalOpen && !params.has('panduan')) {
    params.set('panduan', 'buka');
  }

  for (const s of samePathSteps) {
    if (s.preset && typeof s.preset === 'object') {
      Object.entries(s.preset).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          params.set(key, String(value));
        }
      });
    }
  }

  const qs = params.toString();
  return qs ? `${rawPath}?${qs}` : rawPath;
}

export function GuideProvider({ children }) {
  const [guide, setGuide] = useState(null);
  const pendingPathRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const goToStep = useCallback(
    (steps, idx) => {
      const step = steps[idx];
      if (!step) return;

      const targetUrl = buildStepRoute(steps, idx);
      if (targetUrl) {
        const currentFull = `${location.pathname}${location.search}`;
        const targetPath = targetUrl.split('?')[0];
        const shouldNavigate =
          (idx === 0 && currentFull !== targetUrl) ||
          (idx > 0 && location.pathname !== targetPath);
        if (shouldNavigate) {
          pendingPathRef.current = location.pathname !== targetPath ? targetPath : null;
          navigate(targetUrl);
        } else {
          pendingPathRef.current = null;
        }
      } else {
        pendingPathRef.current = null;
      }

      setGuide({ steps, index: idx });
    },
    [location.pathname, location.search, navigate]
  );

  const startGuide = useCallback(
    (steps) => {
      if (!Array.isArray(steps) || !steps.length) return;
      goToStep(steps, 0);
    },
    [goToStep]
  );

  const nextStep = useCallback(() => {
    if (!guide) return;
    if (guide.index + 1 >= guide.steps.length) {
      pendingPathRef.current = null;
      setGuide(null);
      return;
    }
    goToStep(guide.steps, guide.index + 1);
  }, [guide, goToStep]);

  const prevStep = useCallback(() => {
    if (!guide || guide.index <= 0) return;
    goToStep(guide.steps, guide.index - 1);
  }, [guide, goToStep]);

  const stopGuide = useCallback(() => {
    pendingPathRef.current = null;
    setGuide(null);
  }, []);

  useEffect(() => {
    if (!guide) {
      pendingPathRef.current = null;
      return;
    }

    if (location.pathname === '/login') {
      pendingPathRef.current = null;
      setGuide(null);
      return;
    }

    const step = guide.steps[guide.index];
    const stepPath = step?.route ? step.route.split('?')[0] : null;
    if (!stepPath) return;

    if (pendingPathRef.current) {
      if (location.pathname === pendingPathRef.current) {
        pendingPathRef.current = null;
      }
      return;
    }

    if (location.pathname !== stepPath) {
      setGuide(null);
    }
  }, [guide, location.pathname]);

  return (
    <GuideContext.Provider
      value={{
        guide,
        currentStep: guide ? guide.steps[guide.index] : null,
        startGuide,
        nextStep,
        prevStep,
        stopGuide,
      }}
    >
      {children}
    </GuideContext.Provider>
  );
}

export function useGuide() {
  return useContext(GuideContext);
}