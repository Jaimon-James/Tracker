import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';

/** Add a product: scan its label or type the values. */
export function ProductAddPage() {
  return (
    <>
      <PageHeader title="Add a product" backTo="/products" />
      <ul className="choice-list">
        <li>
          {/* replace: Back from either screen returns to the product list. */}
          <Link to="/products/scan" replace className="choice-card">
            <span className="choice-icon">
              <Icon name="camera" size={26} />
            </span>
            <span className="choice-text">
              <span className="choice-title">Scan the nutrition label</span>
              <span className="choice-description">
                Take a photo or choose one. The values are read on your phone, and you check
                them before saving.
              </span>
            </span>
            <Icon name="chevronRight" size={20} className="list-row-chevron" />
          </Link>
        </li>
        <li>
          <Link to="/products/new" replace className="choice-card">
            <span className="choice-icon">
              <Icon name="edit" size={26} />
            </span>
            <span className="choice-text">
              <span className="choice-title">Enter the values by hand</span>
              <span className="choice-description">
                Type the name and the values from the label.
              </span>
            </span>
            <Icon name="chevronRight" size={20} className="list-row-chevron" />
          </Link>
        </li>
      </ul>
    </>
  );
}
