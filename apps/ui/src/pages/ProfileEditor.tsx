import { useParams } from "react-router-dom";

export function ProfileEditor() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";

  return (
    <div className="p-8">
      <h2 className="text-2xl font-semibold mb-2">
        {isNew ? "Create profile" : `Edit profile ${id}`}
      </h2>
      <p className="text-muted-foreground">
        {isNew
          ? "Editor placeholder for new profile"
          : `Editor placeholder for profile ${id}`}
      </p>
    </div>
  );
}
