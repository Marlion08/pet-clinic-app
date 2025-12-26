import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-primary text-white p-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🐾</span>
            <h1 className="text-xl font-bold">S.S Pet Clinic</h1>
          </div>
          <nav className="hidden md:flex items-center gap-4">
            <Link href="/store" className="hover:underline">Store</Link>
            <Link href="/community" className="hover:underline">Community</Link>
            <Link href="/login" className="bg-white text-primary px-4 py-2 rounded-lg font-medium">
              Login
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="bg-gradient-to-b from-primary/10 to-white py-16 px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Your Pet's Health, Our Priority
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              AI-powered pet companion app for pet owners and veterinary care
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/register"
                className="bg-primary text-white px-8 py-3 rounded-lg font-medium text-lg hover:bg-primary/90 transition"
              >
                Get Started
              </Link>
              <Link
                href="/login"
                className="border-2 border-primary text-primary px-8 py-3 rounded-lg font-medium text-lg hover:bg-primary/10 transition"
              >
                Login
              </Link>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="py-16 px-4">
          <div className="max-w-6xl mx-auto">
            <h3 className="text-2xl font-bold text-center mb-12">Why Choose Us?</h3>
            <div className="grid md:grid-cols-3 gap-8">
              <FeatureCard
                icon="🤖"
                title="AI-Powered Care"
                description="Get instant guidance with our AI assistant for basic health queries and diet recommendations."
              />
              <FeatureCard
                icon="📹"
                title="Video Consultations"
                description="Connect with our veterinarians from the comfort of your home through video calls."
              />
              <FeatureCard
                icon="📝"
                title="Health Journaling"
                description="Track your pet's health with AI-powered journaling and risk assessments."
              />
              <FeatureCard
                icon="🛒"
                title="Online Store"
                description="Shop for pet food, medicines, and accessories with personalized recommendations."
              />
              <FeatureCard
                icon="👥"
                title="Pet Community"
                description="Connect with other pet parents, share moments, and help each other."
              />
              <FeatureCard
                icon="🏆"
                title="Pet of the Week"
                description="Get featured in our community and win exciting prizes!"
              />
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-primary text-white py-16 px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h3 className="text-3xl font-bold mb-4">Ready to give your pet the best care?</h3>
            <p className="text-lg mb-8 opacity-90">
              Join thousands of pet parents who trust S.S Pet Clinic for their furry friends.
            </p>
            <Link
              href="/register"
              className="bg-white text-primary px-8 py-3 rounded-lg font-medium text-lg hover:bg-gray-100 transition inline-block"
            >
              Register Now - It's Free!
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-gray-400">
            © 2024 S.S Pet Clinic, Madurai. All rights reserved.
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 safe-area-inset">
        <div className="flex justify-around py-2">
          <NavItem href="/" icon="🏠" label="Home" />
          <NavItem href="/pets" icon="🐾" label="My Pets" />
          <NavItem href="/store" icon="🛒" label="Store" />
          <NavItem href="/community" icon="👥" label="Community" />
          <NavItem href="/profile" icon="👤" label="Profile" />
        </div>
      </nav>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition">
      <div className="text-4xl mb-4">{icon}</div>
      <h4 className="text-xl font-semibold mb-2">{title}</h4>
      <p className="text-gray-600">{description}</p>
    </div>
  );
}

function NavItem({ href, icon, label }: { href: string; icon: string; label: string }) {
  return (
    <Link href={href} className="flex flex-col items-center py-1 px-3 text-gray-600 hover:text-primary">
      <span className="text-xl">{icon}</span>
      <span className="text-xs mt-1">{label}</span>
    </Link>
  );
}
