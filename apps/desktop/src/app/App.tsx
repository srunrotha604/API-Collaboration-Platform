import { Button } from "@apihub/ui";

export default function App() {
  return (
    <main>
      <h1>APIHUB Desktop</h1>

      <Button onClick={() => alert("APIHub is working!")}>
        Send Request
      </Button>
    </main>
  );
}
