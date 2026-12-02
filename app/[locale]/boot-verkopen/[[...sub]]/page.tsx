import { skSectionRoute } from "../../../sk/sk-route";

const route = skSectionRoute("boot-verkopen");
export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
