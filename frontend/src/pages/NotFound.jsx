export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-blue-400 mb-4">404</h1>
        <p className="text-muted-foreground text-lg">Page not found</p>
        <a href="/" className="mt-6 inline-block px-6 py-2 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition-colors">
          Go Home
        </a>
      </div>
    </div>
  );
}
