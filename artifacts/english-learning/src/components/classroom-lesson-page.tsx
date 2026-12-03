import classroomReaderHtml from '@/lib/classroom-reader.html?raw';

export default function ClassroomLessonPage() {
  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[hsl(var(--accent))]">Teacher tools</p>
        <h1 className="mt-1 text-2xl font-bold tracking-[-.04em] text-[hsl(var(--foreground))]">수업 진행</h1>
        <p className="mt-2 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
          문장을 한 줄씩 듣고, 단어 뜻을 확인하며, 수업용 지문을 편집할 수 있습니다.
          저장한 지문과 단어장은 현재 사용 중인 브라우저에 보관됩니다.
        </p>
      </div>
      <iframe
        srcDoc={classroomReaderHtml}
        title="토스일곡영어 수업 진행 도구"
        allow="fullscreen"
        allowFullScreen
        className="h-[82vh] min-h-[700px] w-full rounded-3xl border border-[hsl(var(--border))] bg-white"
        data-testid="iframe-classroom-reader"
      />
    </section>
  );
}
