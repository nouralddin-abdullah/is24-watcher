import { Button } from "@/components/ui/button";

export default function App() {
  return (
    <div className="min-h-screen bg-background text-foreground p-8">
      <h1 className="text-3xl font-bold mb-4">IS24 Watcher</h1>
      <p className="text-muted-foreground mb-6">UI scaffolding works.</p>
      <Button onClick={() => alert("Button works")}>Click me</Button>
    </div>
  );
}
