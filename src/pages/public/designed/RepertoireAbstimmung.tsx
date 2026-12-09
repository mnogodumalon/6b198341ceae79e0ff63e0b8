// Generated from the plan — the page „repertoire-abstimmung“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedVote } from '@/components/public/DesignedVote';
import { PAGE_BLOCKS } from '@/config/designs';
import { useRepertoireAbstimmungPage } from '@/lib/journey/pages/RepertoireAbstimmung';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { vote: DesignedVote } as unknown as BlockDrawers;

export default function RepertoireAbstimmung() {
  return <DesignedPage slug="repertoire-abstimmung" blocks={PAGE_BLOCKS['repertoire-abstimmung']} page={useRepertoireAbstimmungPage()} draw={DRAW} />;
}
