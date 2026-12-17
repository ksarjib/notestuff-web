import Workspace from "../../components/Workspace";
import {configuredProduct,products} from "../../lib/products";
export const metadata={title:"Explore "+products[configuredProduct].name+" · Interactive demo",description:products[configuredProduct].description};
export default function Demo(){return <Workspace product={configuredProduct}/>}
