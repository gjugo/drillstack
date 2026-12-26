import { AppNav } from "@/components/app-nav";
import { StaySignedIn } from "@/components/stay-signed-in";
import { Toaster } from "@/components/ui/sonner";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="@container flex flex-1 flex-col">
        <div className="grid-of-cells flex flex-1 flex-col">
          <AppNav />
          {children}
        </div>
      </div>
      <StaySignedIn />
      {/* Outside of the container: in some browsers `fixed` would mean inside of it, and a message would scroll away. */}
      <Toaster position="top-center" />
    </>
  );
}
