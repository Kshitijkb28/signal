import content from "@content";
import { EditSlot } from "@/components/editor/EditSlot";
import { Hero } from "@/components/hero/Hero";
import { About } from "@/components/sections/About";
import { Experience } from "@/components/sections/Experience";
import { Projects } from "@/components/sections/Projects";
import { Stack } from "@/components/sections/Stack";
import { Education } from "@/components/sections/Education";
import { Contact } from "@/components/sections/Contact";
import { Footer } from "@/components/sections/Footer";
import { Gap } from "@/components/ui/Gap";
import { interludes } from "@/data/derived";
import { parseContent } from "@/data/schema";
import { deriveView } from "@/data/view";

/** Checked once per build: an invalid `content.json` fails here, so a bad edit never deploys (the live site keeps the last good one). */
const view = deriveView(parseContent(content));
const words = interludes(view);

/**
 * Each section sits in an `EditSlot`: no extra DOM; while the in-page editor is open it renders the draft instead. The
 * hero has its slot inside, around the words only. The gaps stay: the board is at rest while editing.
 */
export default function Page() {
  return (
    <main id="content">
      <Hero profile={view.profile} />
      <Gap {...words.about} />
      <EditSlot id="about">
        <About view={view} />
      </EditSlot>
      <Gap {...words.experience} />
      <EditSlot id="experience">
        <Experience view={view} />
      </EditSlot>
      <Gap {...words.projects} />
      <EditSlot id="projects">
        <Projects view={view} />
      </EditSlot>
      <Gap {...words.stack} />
      <EditSlot id="stack">
        <Stack view={view} />
      </EditSlot>
      <Gap {...words.education} />
      <EditSlot id="education">
        <Education view={view} />
      </EditSlot>
      <Gap {...words.contact} />
      <EditSlot id="contact">
        <Contact view={view} />
      </EditSlot>
      <EditSlot id="footer">
        <Footer view={view} />
      </EditSlot>
    </main>
  );
}
