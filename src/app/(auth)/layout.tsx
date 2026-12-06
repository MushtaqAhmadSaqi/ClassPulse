import React from "react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col justify-center px-4 py-8">
      {children}
    </div>
  );
}
