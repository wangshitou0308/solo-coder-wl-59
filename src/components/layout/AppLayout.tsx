import { Toolbar } from './Toolbar';
import { ResizablePanel } from './ResizablePanel';
import { GlyphList } from '../glyph/GlyphList';
import { GlyphEditor } from '../canvas/GlyphEditor';
import { AxisPanel } from '../font/AxisPanel';
import { TextPreview } from '../text/TextPreview';
import { useAppStore } from '../../store/useAppStore';

export function AppLayout() {
  const { theme } = useAppStore();

  return (
    <div
      className="w-full h-full flex flex-col transition-theme"
      data-theme={theme}
    >
      <Toolbar />

      <div className="flex-1 flex overflow-hidden">
        <ResizablePanel
          direction="horizontal"
          initialSize={260}
          minSize={200}
          maxSize={400}
          firstPanel={<GlyphList />}
          secondPanel={
            <ResizablePanel
              direction="horizontal"
              initialSize={600}
              minSize={400}
              maxSize={1200}
              firstPanel={
                <ResizablePanel
                  direction="vertical"
                  initialSize={500}
                  minSize={300}
                  maxSize={800}
                  firstPanel={<GlyphEditor />}
                  secondPanel={<TextPreview />}
                />
              }
              secondPanel={<AxisPanel />}
            />
          }
        />
      </div>
    </div>
  );
}
