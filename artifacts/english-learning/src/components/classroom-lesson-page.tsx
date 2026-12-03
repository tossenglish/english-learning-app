import classroomReaderHtml from '@/lib/classroom-reader.html?raw';

export default function ClassroomLessonPage() {
  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[hsl(var(--accent))]">English reading</p>
        <h1 className="mt-1 text-2xl font-bold tracking-[-.04em] text-[hsl(var(--foreground))]">독해연습</h1>
        <p className="mt-2 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
          영어 문장을 듣고 읽으며 단어 뜻과 문장 구조를 함께 살펴볼 수 있어요.
          지문과 단어장 저장은 현재 사용 중인 브라우저에 보관됩니다.
        </p>
      </div>
      <iframe
        srcDoc={classroomReaderHtml}
        title="토스일곡아이들 독해연습"
        allow="fullscreen"
        allowFullScreen
        className="h-[82vh] min-h-[700px] w-full rounded-3xl border border-[hsl(var(--border))] bg-white"
        data-testid="iframe-classroom-reader"
      />
    </section>
  );
}
