import { MouseEvent } from 'react';
import { IconLinkVerticalProps } from '@backstage/core-components';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import { BrunoIconColor } from '../components/BrunoLogo';
import { sourceUrl } from '../lib/brunoEntity';
import useOpenInBruno from './useOpenInBruno';
import { brunoTranslationRef } from '../translation';

export default function useFetchInBrunoIconLinkProps(): Omit<
  IconLinkVerticalProps,
  'color'
> {
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity } = useEntity();
  const url = sourceUrl(entity);
  const { openDeepLink } = useOpenInBruno(url);

  return {
    label: t('entityIconLinks.openCollection'),
    icon: <BrunoIconColor />,
    disabled: !url,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      openDeepLink();
    },
  };
}
