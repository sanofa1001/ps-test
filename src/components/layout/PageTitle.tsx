interface PageTitleProps {
  title: string;
  subtitle?: React.ReactNode;
}

function PageTitle({ title, subtitle }: PageTitleProps) {
  return (
    <div className="space-y-2 text-center">
      <h1 className="text-2xl font-semibold leading-tight text-white md:text-3xl">
        {title}
      </h1>
      {subtitle && (
        <p className="mx-auto max-w-3xl text-sm leading-6 text-neutral-400 md:text-base">
          {subtitle}
        </p>
      )}
    </div>
  );
}

export default PageTitle;
