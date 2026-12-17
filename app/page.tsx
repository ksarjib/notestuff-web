import Workspace from "../components/Workspace";
import {configuredProduct, products} from "../lib/products";
export const metadata={title:products[configuredProduct].name,description:products[configuredProduct].description};
export default function Home(){return <Workspace product={configuredProduct}/>}
