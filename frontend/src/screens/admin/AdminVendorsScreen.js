// Admin > Vendor halal status: an admin can set any vendor's shop to halal
// or not halal. Uses the same endpoint as the vendor's own Profile switch.
import Screen from '../../components/Screen';
import ShopHalalSettings from '../../components/ShopHalalSettings';

export default function AdminVendorsScreen() {
  return (
    <Screen>
      <ShopHalalSettings scope="all" />
    </Screen>
  );
}
