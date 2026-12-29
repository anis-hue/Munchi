// Admin tab 3, Manage Vendors & All Deals. Both sections are existing
// screens; the section is in the URL (?section=deals).
import PageHeader from '../../components/layout/PageHeader';
import SectionSwitch from '../../components/layout/SectionSwitch';
import ManageDealsScreen from '../deals/ManageDealsScreen';
import AdminVendorsScreen from './AdminVendorsScreen';

const SECTIONS = [
  { value: 'vendors', label: 'Vendors' },
  { value: 'deals', label: 'All deals' },
];

export default function AdminVendorsDealsScreen({ navigation, route }) {
  const section = route.params?.section === 'deals' ? 'deals' : 'vendors';
  const header = (
    <>
      <PageHeader
        title="Manage Vendors & All Deals"
        subtitle={section === 'deals' ? "Review, edit, pause or remove any shop's deals" : 'Every shop, its owner, status and activity'}
      />
      <SectionSwitch options={SECTIONS} value={section} onChange={(value) => navigation.setParams({ section: value })} />
    </>
  );

  if (section === 'deals') return <ManageDealsScreen navigation={navigation} route={route} header={header} />;
  return <AdminVendorsScreen navigation={navigation} header={header} />;
}
