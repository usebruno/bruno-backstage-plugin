import { Page } from '@backstage/core-components';
import AddBrunoEntityPage from './AddBrunoEntityPage';

const LegacyAddBrunoEntityPage: React.FC = () => (
  <Page themeId="home">
    <AddBrunoEntityPage />
  </Page>
);

export default LegacyAddBrunoEntityPage;
