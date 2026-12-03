import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAdminAccess } from '@/hooks/use-admin-access';
import { apiFetch } from '@/lib/api-fetch';
import classroomReaderHtml from '@/lib/classroom-reader.html?raw';

type ClassroomPreset = { title: string; text: string; gloss: string };
type ClassroomMessage = {
  type: string;
  presets?: ClassroomPreset[];
};

export default function ClassroomLessonPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const initializationStarted = useRef(false);
  const [frameReady, setFrameReady] = useState(false);
  const [localPresets, setLocalPresets] = useState<ClassroomPreset[] | null>(null);
  const [syncStatus, setSyncStatus] = useState('공용 콘텐츠를 연결하는 중이에요…');
  const { isAdmin, isChecking } = useAdminAccess();

  const sendToFrame = (message: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(message, window.location.origin);
  };

  useLayoutEffect(() => {
    const handleMessage = (event: MessageEvent<ClassroomMessage>) => {
      if (event.source !== iframeRef.current?.contentWindow || event.origin !== window.location.origin) return;
      if (event.data?.type === 'classroom:ready' && Array.isArray(event.data.presets)) {
        setLocalPresets(event.data.presets);
        setFrameReady(true);
        return;
      }
      if (event.data?.type !== 'classroom:save') return;

      if (!isAdmin) {
        sendToFrame({ type: 'classroom:save-result', ok: false });
        setSyncStatus('공용 콘텐츠 수정은 관리자만 저장할 수 있어요.');
        return;
      }
      const presets = event.data.presets;
      if (!Array.isArray(presets)) return;

      setSyncStatus('공용 콘텐츠를 저장하는 중이에요…');
      void apiFetch('/api/admin/classroom-content', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presets }),
      })
        .then(async (response) => {
          if (!response.ok) {
            const body = await response.json().catch(() => null) as { error?: string } | null;
            throw new Error(body?.error || '공용 서버에 저장하지 못했습니다.');
          }
          setSyncStatus('변경 내용을 공용 서버에 저장했습니다. 모든 회원에게 같은 자료가 표시됩니다.');
          sendToFrame({ type: 'classroom:save-result', ok: true });
        })
        .catch((error: unknown) => {
          setSyncStatus(error instanceof Error ? error.message : '공용 서버에 저장하지 못했습니다.');
          sendToFrame({ type: 'classroom:save-result', ok: false });
        });
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isAdmin]);

  useEffect(() => {
    if (!frameReady || isChecking || !localPresets || initializationStarted.current) return;

    initializationStarted.current = true;
    let cancelled = false;
    const initializeSharedContent = async () => {
      setSyncStatus('공용 콘텐츠를 불러오는 중이에요…');
      try {
        const response = await apiFetch('/api/classroom-content', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!response.ok) throw new Error('공용 콘텐츠를 불러오지 못했습니다.');
        const shared = await response.json() as { presets?: ClassroomPreset[] };
        if (cancelled) return;

        if (Array.isArray(shared.presets) && shared.presets.length > 0) {
          sendToFrame({ type: 'classroom:content', presets: shared.presets, canManage: isAdmin });
          setSyncStatus('공용 콘텐츠를 불러왔습니다. 지문 자료는 모든 회원에게 동일하게 표시됩니다.');
          return;
        }

        if (isAdmin && localPresets.length > 0) {
          const saveResponse = await apiFetch('/api/admin/classroom-content', {
            method: 'PUT',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ presets: localPresets }),
          });
          if (!saveResponse.ok) throw new Error('이 브라우저의 독해 자료를 공용 서버에 옮기지 못했습니다.');
          const saved = await saveResponse.json() as { presets?: ClassroomPreset[] };
          if (cancelled) return;
          sendToFrame({
            type: 'classroom:content',
            presets: saved.presets ?? localPresets,
            canManage: true,
          });
          setSyncStatus('이 브라우저의 독해 자료를 공용 서버에 저장했습니다. 이제 다른 회원도 사용할 수 있습니다.');
          return;
        }

        sendToFrame({ type: 'classroom:content', presets: [], canManage: isAdmin });
        setSyncStatus('공용 자료가 아직 없습니다. 관리자 계정으로 독해연습을 열면 현재 자료가 공용 서버에 저장됩니다.');
      } catch (error) {
        if (cancelled) return;
        sendToFrame({ type: 'classroom:content', presets: [], canManage: isAdmin });
        setSyncStatus(error instanceof Error ? error.message : '공용 콘텐츠를 불러오지 못했습니다.');
      }
    };

    void initializeSharedContent();
    return () => {
      cancelled = true;
    };
  }, [frameReady, isAdmin, isChecking, localPresets]);

  const requestFrameContent = () => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'classroom:init-request' }, window.location.origin);
  };

  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[hsl(var(--accent))]">English reading</p>
        <h1 className="mt-1 text-2xl font-bold tracking-[-.04em] text-[hsl(var(--foreground))]">독해연습</h1>
        <p className="mt-2 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
          영어 문장을 듣고 읽으며 단어 뜻과 문장 구조를 함께 살펴볼 수 있어요.
          지문 자료는 공용 서버에서 불러오고, 개인 단어 보관함과 화면 설정은 이 브라우저에 저장됩니다.
        </p>
        <p role="status" aria-live="polite" className="mt-2 text-xs font-semibold text-[hsl(var(--muted-foreground))]">
          {syncStatus}
        </p>
      </div>
      <iframe
        ref={iframeRef}
        srcDoc={classroomReaderHtml}
        onLoad={requestFrameContent}
        title="토스일곡아이들 독해연습"
        allow="fullscreen"
        allowFullScreen
        className="h-[82vh] min-h-[700px] w-full rounded-3xl border border-[hsl(var(--border))] bg-white"
        data-testid="iframe-classroom-reader"
      />
    </section>
  );
}
