import { MouseEvent } from 'react';
import { IconLinkVerticalProps } from '@backstage/core-components';
import { useEntity } from '@backstage/plugin-catalog-react';
import { BrunoIconColor } from '../components/BrunoLogo';
import { sourceUrl } from '../lib/brunoEntity';
import useOpenInBruno from './useOpenInBruno';

export default function useFetchInBrunoIconLinkProps(): Omit<
  IconLinkVerticalProps,
  'color'
> {
  const { entity } = useEntity();
  const url = sourceUrl(entity);
  const { openDeepLink } = useOpenInBruno(url);

  return {
    label: 'Open Collection',
    icon: <BrunoIconColor />,
    disabled: !url,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      openDeepLink();
    },
  };
}
